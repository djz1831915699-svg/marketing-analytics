import { GROUPS, MEALS, QUESTIONS, STORES, VERSION, segment, validateAnswers } from "./survey";
import { getLocalRecord, localRequest, recordsToCsv, saveDeliveryRecord } from "./local-store";
import type { LocalRecord } from "./local-store";
import type { Assignment } from "./survey";
import { submitEmailForm } from "./form-transport";

export const EMAIL_RECIPIENT = "jdiaoad@connect.ust.hk";
const SURVEY_URL = "https://djz1831915699-svg.github.io/marketing-analytics/cafe-de-coral-survey/";
const inFlight = new Map<string, Promise<LocalRecord>>();

export function emailPayload(record: LocalRecord): Record<string, string> {
  const a = record.assignment;
  const [food, service, menu] = GROUPS[a.group - 1];
  const data: Record<string, string> = {
    _subject: "[CDC " + (a.mode === "pretest" ? "PRETEST" : "LIVE") + "] " + a.receipt + " " + a.store,
    _template: "table", _captcha: "false", _url: SURVEY_URL,
    record_type: a.mode === "pretest" ? "PRETEST_RESPONSE" : "FORMAL_RESPONSE",
    response_id: a.id, receipt: a.receipt!, survey_version: VERSION,
    started_at: a.createdAt!, completed_at: record.completedAt,
    duration_seconds: String(record.durationSeconds),
    duration_under_60_seconds: String(record.durationSeconds < 60),
    recruitment_source: a.store + " " + STORES[a.store], gender: a.gender || "Not provided",
    experiment_group: String(a.group), food_quality: food ? "Improved" : "Current",
    service_efficiency: service ? "Improved" : "Current", meal_options: menu ? "Improved" : "Current",
    meal_image: MEALS[a.meal].id + " " + MEALS[a.meal].en, customer_segment: segment(record.answers),
  };
  for (const q of QUESTIONS) {
    const value = record.answers[q.key];
    const labels = q.options?.find(o => o[0] === value);
    data[q.key + " — " + q.zh + " / " + q.en] = labels
      ? value + " | " + labels[1] + " / " + labels[2]
      : value === "NA" ? "NA — 不適用 / Not applicable" : value + " / 7";
  }
  data.answers_json = JSON.stringify({ schemaVersion: 1, channel: "email", assignment: a,
    completedAt: record.completedAt, durationSeconds: record.durationSeconds, answers: record.answers });
  data.answers_csv = recordsToCsv([record], false);
  return data;
}

function deliver(id: string): Promise<LocalRecord> {
  const existing = inFlight.get(id);
  if (existing) return existing;
  const pending = (async () => {
    let record = getLocalRecord(id);
    if (record.emailDelivery?.status === "accepted") return record;
    record = {
      ...record, source: "github-pages-email", centralSubmission: false,
      assignment: { ...record.assignment, receipt: record.assignment.receipt!.replace(/^LOCAL-/, "CDC-") },
      emailDelivery: { status: "pending", recipient: EMAIL_RECIPIENT },
    };
    saveDeliveryRecord(record);
    try {
      await submitEmailForm(emailPayload(record));
    } catch {
      throw new Error("未能確認發送。完整答卷已保存在此裝置，請檢查連線後重試。 / Sending could not be confirmed. Your complete response is saved on this device. Check your connection and retry.");
    }
    const acceptedAt = new Date().toISOString();
    record = { ...record, centralSubmission: true,
      assignment: { ...record.assignment, emailAcceptedAt: acceptedAt },
      emailDelivery: { status: "accepted", recipient: EMAIL_RECIPIENT, acceptedAt } };
    saveDeliveryRecord(record);
    return record;
  })();
  inFlight.set(id, pending);
  pending.finally(() => inFlight.delete(id)).catch(() => {});
  return pending;
}

export async function emailRequest(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(input instanceof Request ? input.url : String(input), SURVEY_URL);
  const method = init?.method || "GET";
  const local = await localRequest(input, init);
  if (!local.ok || url.pathname !== "/api/responses" || method !== "POST") return local;
  const saved = await local.json() as { receipt: string; alreadySubmitted?: boolean };
  const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}");
  const mode = body.mode === "pretest" ? "pretest" : "live";
  const sessionResponse = await localRequest("/api/session?mode=" + mode);
  const { session } = await sessionResponse.json() as { session: Assignment };
  try {
    const previous = getLocalRecord(session.id);
    if (previous.emailDelivery?.status !== "accepted" && !inFlight.has(session.id) && body.answers !== undefined) {
      const checked = validateAnswers(body.answers);
      if (!checked.answers) return Response.json({ error: "請完成全部問題 / Please answer every question", errors: checked.errors }, { status: 400 });
      if (QUESTIONS.some(q => previous.answers[q.key] !== checked.answers![q.key])) {
        const completedAt = new Date().toISOString();
        saveDeliveryRecord({ ...previous, answers: checked.answers, completedAt,
          durationSeconds: Math.max(0, Math.round((Date.parse(completedAt) - Date.parse(previous.assignment.createdAt!)) / 1000)),
          assignment: { ...previous.assignment, submittedAt: completedAt } });
      }
    }
    const record = await deliver(session.id);
    return Response.json({ receipt: record.assignment.receipt, submittedAt: record.completedAt,
      emailAcceptedAt: record.emailDelivery!.acceptedAt, alreadySubmitted: saved.alreadySubmitted });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Sending failed. Please retry." }, { status: 503 });
  }
}
