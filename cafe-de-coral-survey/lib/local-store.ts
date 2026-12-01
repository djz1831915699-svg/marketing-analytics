import { GROUPS, MEALS, QUESTIONS, STORES, VERSION, segment, validateAnswers } from "./survey";
import type { Answers, Assignment } from "./survey";

const PREFIX = VERSION + "-github-pages";
const SESSION_KEY = (mode: string) => PREFIX + "-session-" + mode;
const RECORD_KEY = (id: string) => PREFIX + "-record-" + id;
const IMPORT_KEY = PREFIX + "-researcher-imports";
type LocalSession = Assignment & { gender: string };
export type LocalRecord = {
  schemaVersion: 1;
  source: "github-pages-local" | "github-pages-email";
  centralSubmission: boolean;
  emailDelivery?: { status: "pending" | "accepted"; recipient: string; acceptedAt?: string };
  assignment: LocalSession;
  completedAt: string;
  durationSeconds: number;
  answers: Answers;
};

function randomIndex(n: number) {
  const limit = 0x100000000 - (0x100000000 % n);
  let value: number;
  do { value = crypto.getRandomValues(new Uint32Array(1))[0]; } while (value >= limit);
  return value % n;
}
function readSession(mode: string): LocalSession | null {
  const raw = localStorage.getItem(SESSION_KEY(mode));
  if (!raw) return null;
  const session = JSON.parse(raw) as LocalSession;
  if (session.mode !== mode || !/^local_[a-f0-9-]{36}$/.test(session.id) || !Number.isInteger(session.group) || session.group < 1 || session.group > 8 || !Number.isInteger(session.meal) || session.meal < 0 || session.meal > 2) {
    throw new Error("本機答卷資料無法讀取。請保留現有資料並聯絡研究者。 / The saved record cannot be read. Preserve it and contact the researcher.");
  }
  return session;
}

export function validateLocalRecord(value: unknown): LocalRecord {
  if (!value || typeof value !== "object") throw new Error("不是有效的問卷答卷 / Invalid response file");
  const record = value as LocalRecord;
  const a = record.assignment;
  const channelValid = record.source === "github-pages-local"
    ? record.centralSubmission === false && !record.emailDelivery
    : record.source === "github-pages-email" && !!record.emailDelivery
      && typeof record.emailDelivery.recipient === "string"
      && ((record.emailDelivery.status === "pending" && record.centralSubmission === false)
        || (record.emailDelivery.status === "accepted" && record.centralSubmission === true && !!record.emailDelivery.acceptedAt && Number.isFinite(Date.parse(record.emailDelivery.acceptedAt))));
  if (record.schemaVersion !== 1 || !channelValid || !a || !/^local_[a-f0-9-]{36}$/.test(a.id) || !["live", "pretest"].includes(a.mode) || !Number.isInteger(a.group) || a.group < 1 || a.group > 8 || !Number.isInteger(a.meal) || a.meal < 0 || a.meal > 2 || !Object.hasOwn(STORES, a.store) || !a.createdAt || !Number.isFinite(Date.parse(a.createdAt)) || !a.receipt || !/^(LOCAL|CDC)-[A-Z0-9]{8}$/.test(a.receipt) || !Number.isFinite(Date.parse(record.completedAt)) || !Number.isFinite(record.durationSeconds) || record.durationSeconds < 0 || validateAnswers(record.answers).errors.length) {
    throw new Error("答卷格式或答案未通過檢查 / Response validation failed");
  }
  return record;
}

export async function localRequest(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    const url = new URL(input instanceof Request ? input.url : String(input), "https://local.invalid");
    const method = init?.method || "GET";
    if (url.pathname === "/api/session" && method === "GET") {
      const mode = url.searchParams.get("mode") === "pretest" ? "pretest" : "live";
      return Response.json({ session: readSession(mode) });
    }
    const body = JSON.parse(typeof init?.body === "string" ? init.body : "{}");
    const mode = body.mode === "pretest" ? "pretest" : "live";
    if (url.pathname === "/api/session" && method === "POST") {
      if (!["consent", "adult", "hongKong", "priorVisit"].every(key => body[key] === true)) return Response.json({ error: "請先完成四項確認 / Please confirm all four statements" }, { status: 400 });
      const existing = readSession(mode);
      if (existing) return Response.json({ session: existing });
      const session: LocalSession = {
        id: "local_" + crypto.randomUUID(), group: randomIndex(8) + 1, meal: randomIndex(3), mode,
        store: typeof body.store === "string" && Object.hasOwn(STORES, body.store) ? body.store : "OPEN",
        gender: ["Female", "Male", "Other", "Prefer not to say"].includes(body.gender) ? body.gender : "",
        createdAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY(mode), JSON.stringify(session));
      return Response.json({ session }, { status: 201 });
    }
    if (url.pathname === "/api/responses" && method === "POST") {
      const session = readSession(mode);
      if (!session) return Response.json({ error: "請先開始問卷 / Start the survey first" }, { status: 401 });
      const existing = localStorage.getItem(RECORD_KEY(session.id));
      if (existing) {
        const previous = validateLocalRecord(JSON.parse(existing));
        const completedSession = { ...previous.assignment, submittedAt: previous.completedAt };
        localStorage.setItem(SESSION_KEY(mode), JSON.stringify(completedSession));
        return Response.json({ receipt: previous.assignment.receipt, submittedAt: previous.completedAt, alreadySubmitted: true });
      }
      const checked = validateAnswers(body.answers);
      if (!checked.answers) return Response.json({ error: "請完成全部問題 / Please answer every question", errors: checked.errors }, { status: 400 });
      const completedAt = new Date().toISOString();
      const record: LocalRecord = {
        schemaVersion: 1, source: "github-pages-local", centralSubmission: false,
        assignment: { ...session, receipt: "LOCAL-" + crypto.randomUUID().slice(0, 8).toUpperCase(), submittedAt: completedAt },
        completedAt, durationSeconds: Math.max(0, Math.round((Date.parse(completedAt) - Date.parse(session.createdAt!)) / 1000)), answers: checked.answers,
      };
      localStorage.setItem(RECORD_KEY(session.id), JSON.stringify(record));
      localStorage.setItem(SESSION_KEY(mode), JSON.stringify(record.assignment));
      return Response.json({ receipt: record.assignment.receipt, submittedAt: completedAt });
    }
    return Response.json({ error: "Unavailable in local mode" }, { status: 404 });
  } catch {
    return Response.json({ error: "此瀏覽器未能保存答卷。請檢查儲存空間或瀏覽器設定。 / This browser could not save the response. Check browser storage settings and available space." }, { status: 503 });
  }
}

export function getLocalRecord(id: string): LocalRecord {
  const raw = localStorage.getItem(RECORD_KEY(id));
  if (!raw) throw new Error("找不到已保存的答卷 / Saved response unavailable");
  return validateLocalRecord(JSON.parse(raw));
}
export function saveDeliveryRecord(record: LocalRecord) {
  validateLocalRecord(record);
  localStorage.setItem(RECORD_KEY(record.assignment.id), JSON.stringify(record));
  localStorage.setItem(SESSION_KEY(record.assignment.mode), JSON.stringify(record.assignment));
}
export function recordsToCsv(records: LocalRecord[], includeDeliveryMetadata = true) {
  const meta = ["record_type", "central_submission", "id", "mode", "created_at", "completed_at", "duration_seconds", "duration_under_60_seconds", "recruitment_source", "gender", "experiment_group", "food_quality", "service_efficiency", "meal_options", "meal_image", "customer_segment", "receipt", "email_delivery_status", "email_accepted_at"];
  const na = QUESTIONS.filter(q => q.section === "B");
  const header = [...meta, ...QUESTIONS.map(q => q.key), ...na.map(q => q.key + "_not_applicable")];
  const keep = header.map((name, i) => includeDeliveryMetadata || !["central_submission", "email_delivery_status", "email_accepted_at"].includes(name) ? i : -1).filter(i => i >= 0);
  const quote = (value: unknown) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
  const rows = records.map(value => {
    const record = validateLocalRecord(value), a = record.assignment;
    return [a.mode === "pretest" ? "PRETEST_RESPONSE" : record.source === "github-pages-email" ? "EMAIL_RESPONSE" : "LOCAL_RESPONSE", record.centralSubmission, a.id, a.mode, a.createdAt, record.completedAt, record.durationSeconds, record.durationSeconds < 60, a.store, a.gender, a.group, ...GROUPS[a.group - 1], MEALS[a.meal].id, segment(record.answers), a.receipt, record.emailDelivery?.status || "", record.emailDelivery?.acceptedAt || "",
      ...QUESTIONS.map(q => record.answers[q.key] === "NA" ? "" : record.answers[q.key]), ...na.map(q => record.answers[q.key] === "NA" ? 1 : 0)].filter((_, i) => keep.includes(i)).map(quote).join(",");
  });
  return "\ufeff" + [header.filter((_, i) => keep.includes(i)).map(quote).join(","), ...rows].join("\r\n") + "\r\n";
}
export function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadSavedRecord(id: string, format: "json" | "csv") {
  const record = getLocalRecord(id), stem = "CDC_" + record.assignment.receipt;
  downloadText(format === "json" ? JSON.stringify(record, null, 2) : recordsToCsv([record]), stem + "." + format, format === "json" ? "application/json" : "text/csv;charset=utf-8");
}
export function importedRecords(): LocalRecord[] {
  const raw = localStorage.getItem(IMPORT_KEY);
  return raw ? (JSON.parse(raw) as unknown[]).map(validateLocalRecord) : [];
}
export function saveImportedRecords(records: LocalRecord[]) {
  localStorage.setItem(IMPORT_KEY, JSON.stringify(records.map(validateLocalRecord)));
}
