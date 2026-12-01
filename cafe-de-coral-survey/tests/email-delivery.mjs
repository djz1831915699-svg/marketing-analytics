import assert from "node:assert/strict";
import { build } from "esbuild";
import fs from "node:fs";

const storage = new Map();
globalThis.localStorage = {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: key => storage.delete(key),
};
const nodes = [], listeners = new Set();
let expire, onSubmit;
const origin = "https://djz1831915699-svg.github.io";
globalThis.window = {
  location: { href: origin + "/marketing-analytics/cafe-de-coral-survey/?mode=pretest", origin },
  setTimeout: callback => { expire = callback; return 1; }, clearTimeout() {},
  addEventListener: (_name, callback) => listeners.add(callback),
  removeEventListener: (_name, callback) => listeners.delete(callback),
};
globalThis.document = {
  body: { appendChild: element => nodes.push(element) },
  createElement(tag) {
    const element = { tag, children: [], contentWindow: {},
      appendChild(child) { this.children.push(child); },
      remove() { const i = nodes.indexOf(this); if (i >= 0) nodes.splice(i, 1); },
      submit() { onSubmit(this); },
    };
    return element;
  },
};
function payload(form) { return Object.fromEntries(form.children.map(x => [x.name, x.value])); }
function acknowledgement(form, overrides = {}) {
  const posted = payload(form), frame = nodes.find(x => x.tag === "iframe" && x.name === form.target);
  assert.equal(form.method, "POST");
  assert.equal(form.action, "https://formsubmit.co/e54a7c68269c21e83048aad51625e3f3");
  const next = new URL(posted._next);
  assert.equal(next.origin, origin);
  assert.equal(next.pathname, "/marketing-analytics/cafe-de-coral-survey/email-received.html");
  const event = { origin, source: frame.contentWindow,
    data: { type: "CDC_EMAIL_ACCEPTED", token: next.searchParams.get("submission_token") }, ...overrides };
  for (const listener of [...listeners]) listener(event);
}
async function moduleFor(entry) {
  const b = await build({ entryPoints: [entry], bundle: true, platform: "node", format: "esm", write: false });
  return import("data:text/javascript;base64," + Buffer.from(b.outputFiles[0].text).toString("base64"));
}
const mail = await moduleFor("lib/email-delivery.ts");
const local = await moduleFor("lib/local-store.ts");
const questions = JSON.parse(fs.readFileSync("lib/survey.json", "utf8"));
const answers = Object.fromEntries(questions.map(q => [q.key, q.type === "rating" ? 4 : q.options[0][0]]));
answers.Q9_taste_consistency = "NA";
const enrollment = { adult: true, hongKong: true, priorVisit: true, consent: true, mode: "pretest", store: "S03", gender: "Female" };
async function call(handler, path, body) {
  const response = await handler(path, body === undefined ? undefined : { method: "POST", body: JSON.stringify(body) });
  return { status: response.status, data: await response.json() };
}
const first = await call(mail.emailRequest, "/api/session", enrollment);
let attempts = 0, posted;
onSubmit = form => {
  attempts++; posted = payload(form);
  assert.equal(local.getLocalRecord(first.data.session.id).emailDelivery.status, "pending");
  // An activation/error page does not call the same-origin receipt page.
  expire();
};
assert.equal((await call(mail.emailRequest, "/api/responses", { mode: "pretest", answers: {} })).status, 400);
assert.equal(attempts, 0);
const rejected = await call(mail.emailRequest, "/api/responses", { mode: "pretest", answers });
assert.equal(rejected.status, 503);
let record = local.getLocalRecord(first.data.session.id);
assert.equal(record.centralSubmission, false);
assert.equal(record.emailDelivery.status, "pending");
assert.equal(Object.keys(record.answers).length, 30);
assert.equal(record.assignment.group, first.data.session.group);
assert.equal(record.assignment.store, "S03");
assert.equal(record.answers.Q9_taste_consistency, "NA");
assert.equal(posted.record_type, "PRETEST_RESPONSE");
assert.match(posted._subject, /PRETEST/);
assert.equal(posted.experiment_group, String(first.data.session.group));
assert.equal(posted.gender, "Female");
for (const q of questions) assert.ok(Object.keys(posted).some(k => k.startsWith(q.key + " — ")));
assert.equal(Object.keys(JSON.parse(posted.answers_json).answers).length, 30);
assert.match(posted.answers_csv, /Q9_taste_consistency_not_applicable/);
assert.doesNotMatch(posted.answers_csv, /email_delivery_status|central_submission/);
assert.equal(nodes.length, 0);
assert.equal(listeners.size, 0);

// Retrying an unchanged response must not turn a fast response into a slow one.
const originalCompletion = "2026-11-30T12:00:15.000Z";
local.saveDeliveryRecord({ ...record, completedAt: originalCompletion, durationSeconds: 15,
  assignment: { ...record.assignment, createdAt: "2026-11-30T12:00:00.000Z", submittedAt: originalCompletion } });
assert.equal((await call(mail.emailRequest, "/api/responses", { mode: "pretest", answers })).status, 503);
assert.equal(local.getLocalRecord(first.data.session.id).completedAt, originalCompletion);
assert.equal(local.getLocalRecord(first.data.session.id).durationSeconds, 15);

onSubmit = form => {
  attempts++; posted = payload(form);
  acknowledgement(form, { origin: "https://example.invalid" });
  acknowledgement(form, { source: {} });
  acknowledgement(form, { data: { type: "CDC_EMAIL_ACCEPTED", token: "wrong" } });
  assert.equal(local.getLocalRecord(first.data.session.id).emailDelivery.status, "pending");
  assert.equal(listeners.size, 1);
  acknowledgement(form);
};
const accepted = await call(mail.emailRequest, "/api/responses", {
  mode: "pretest", answers: { ...answers, Q21_future_choice_intention: 6 }, email: "ignored@example.invalid",
});
assert.equal(accepted.status, 200);
assert.ok(accepted.data.emailAcceptedAt);
assert.match(accepted.data.receipt, /^CDC-/);
record = local.getLocalRecord(first.data.session.id);
assert.equal(record.centralSubmission, true);
assert.equal(record.emailDelivery.status, "accepted");
assert.equal(record.emailDelivery.recipient, "jdiaoad@connect.ust.hk");
assert.equal(record.answers.Q21_future_choice_intention, 6);
assert.equal(JSON.parse(posted.answers_json).answers.Q21_future_choice_intention, 6);
assert.equal(nodes.length, 0);
assert.equal(listeners.size, 0);
const before = attempts;
const duplicate = await call(mail.emailRequest, "/api/responses", { mode: "pretest", answers });
assert.equal(duplicate.data.alreadySubmitted, true);
assert.equal(attempts, before);
assert.equal(local.getLocalRecord(first.data.session.id).answers.Q21_future_choice_intention, 6);
assert.ok((await call(mail.emailRequest, "/api/session?mode=pretest")).data.session.emailAcceptedAt);
assert.match(local.recordsToCsv([record]), /email_accepted_at/);

// An old locally saved response stays private until an explicit send action.
const legacy = await call(local.localRequest, "/api/session", { ...enrollment, mode: "live" });
await call(local.localRequest, "/api/responses", { mode: "live", answers });
assert.equal(local.getLocalRecord(legacy.data.session.id).source, "github-pages-local");
assert.equal(attempts, before);
let release;
onSubmit = form => { attempts++; posted = payload(form); release = () => acknowledgement(form); };
const one = call(mail.emailRequest, "/api/responses", { mode: "live" });
const two = call(mail.emailRequest, "/api/responses", { mode: "live" });
while (!release) await new Promise(resolve => setTimeout(resolve, 0));
assert.equal(attempts, before + 1);
release();
const completed = await Promise.all([one, two]);
assert.ok(completed.every(x => x.status === 200));
assert.equal(completed[0].data.receipt, completed[1].data.receipt);
assert.equal(local.getLocalRecord(legacy.data.session.id).emailDelivery.status, "accepted");
assert.match(posted._subject, /LIVE/);
assert.equal(nodes.length, 0);
assert.equal(listeners.size, 0);
console.log("PASS: complete 30-answer form payload, fixed recipient, pretest separation, durable failed sends, edited retries, validated origin/source/receipt token, duplicate/concurrent-send guards and explicit legacy forwarding.");
