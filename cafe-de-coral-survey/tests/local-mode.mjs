import assert from "node:assert/strict";
import { build } from "esbuild";
import fs from "node:fs";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};
const bundled = await build({ entryPoints: ["lib/local-store.ts"], bundle: true, platform: "node", format: "esm", write: false });
const local = await import("data:text/javascript;base64," + Buffer.from(bundled.outputFiles[0].text).toString("base64"));
async function call(path, body) {
  const response = await local.localRequest(path, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
  return { status: response.status, data: await response.json() };
}
assert.equal((await call("/api/session")).data.session, null);
assert.equal((await call("/api/session", { consent: true })).status, 400);
const enrollment = { consent: true, adult: true, hongKong: true, priorVisit: true, mode: "live", store: "S02", gender: "Female" };
const initial = await call("/api/session", enrollment);
assert.equal(initial.status, 201);
const session = initial.data.session;
assert.ok(session.group >= 1 && session.group <= 8);
assert.ok(session.meal >= 0 && session.meal <= 2);
assert.equal((await call("/api/session", enrollment)).data.session.id, session.id);
assert.equal((await call("/api/session")).data.session.group, session.group);
assert.equal((await call("/api/session?mode=pretest")).data.session, null);
const questions = JSON.parse(fs.readFileSync("lib/survey.json", "utf8"));
const answers = Object.fromEntries(questions.map(q => [q.key, q.type === "rating" ? 4 : q.options[0][0]]));
answers.Q9_taste_consistency = "NA";
assert.equal((await call("/api/responses", { answers: {} })).status, 400);
assert.equal((await call("/api/responses", { answers: { ...answers, Q21_future_choice_intention: 8 } })).status, 400);
const saved = await call("/api/responses", { answers, experiment_group: 99 });
assert.equal(saved.status, 200);
assert.match(saved.data.receipt, /^LOCAL-/);
const record = local.getLocalRecord(session.id);
assert.equal(record.centralSubmission, false);
assert.equal(record.assignment.group, session.group);
assert.equal(record.assignment.store, "S02");
assert.equal(Object.keys(record.answers).length, 30);
const duplicate = await call("/api/responses", { answers: { ...answers, Q21_future_choice_intention: 7 } });
assert.equal(duplicate.data.alreadySubmitted, true);
assert.equal(local.getLocalRecord(session.id).answers.Q21_future_choice_intention, 4);
assert.equal((await call("/api/session")).data.session.submittedAt, record.completedAt);
const pretest = await call("/api/session", { ...enrollment, mode: "pretest" });
assert.notEqual(pretest.data.session.id, session.id);
assert.equal((await call("/api/session")).data.session.id, session.id);
const csv = local.recordsToCsv([record]);
assert.match(csv, /central_submission/);
assert.match(csv, /Q9_taste_consistency_not_applicable/);
assert.equal(csv.trim().split("\r\n").length, 2);
assert.throws(() => local.validateLocalRecord({ ...record, assignment: { ...record.assignment, group: 99 } }));
local.saveImportedRecords([record]);
assert.equal(local.importedRecords()[0].assignment.id, session.id);
console.log("PASS: local enrollment, stable random assignment, separate modes, 30-answer validation, honest local-save metadata, idempotent completion, import validation and CSV export.");
