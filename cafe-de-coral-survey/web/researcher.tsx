/// <reference types="vite/client" />
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Brand } from "../app/survey";
import { downloadText, importedRecords, recordsToCsv, saveImportedRecords, validateLocalRecord } from "../lib/local-store";
import type { LocalRecord } from "../lib/local-store";
import "../app/globals.css";
import "./pages.css";

function Researcher() {
  const [records, setRecords] = useState<LocalRecord[]>([]), [mode, setMode] = useState("live");
  const [message, setMessage] = useState(""), [error, setError] = useState("");
  useEffect(() => { try { setRecords(importedRecords()); } catch { setError("未能讀取本機整理資料，請重新匯入下載的 JSON 答卷。"); } }, []);
  const selected = records.filter(r => r.assignment.mode === mode);
  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(""); setMessage("");
    try {
      const incoming: LocalRecord[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 1_000_000) throw new Error(file.name + " 超過單個答卷檔案大小上限。");
        const value = JSON.parse(await file.text());
        incoming.push(...(Array.isArray(value) ? value : [value]).map(validateLocalRecord));
      }
      const merged = new Map(records.map(r => [r.assignment.id, r])); let added = 0, duplicates = 0;
      for (const record of incoming) {
        const existing = merged.get(record.assignment.id);
        if (existing) {
          if (JSON.stringify(existing) !== JSON.stringify(record)) throw new Error("同一填答編號有不同內容，請核對後再匯入。原有資料已保留。");
          duplicates++;
        } else { merged.set(record.assignment.id, record); added++; }
      }
      const next = [...merged.values()]; saveImportedRecords(next); setRecords(next);
      setMessage("已匯入 " + added + " 份答卷；略過 " + duplicates + " 份完全相同的重複答卷。");
    } catch (e) { setError(e instanceof Error ? e.message : "答卷匯入失敗，原有資料已保留。"); }
  }
  return <div className="app-shell"><header className="site-header"><Brand homeHref={import.meta.env.BASE_URL}/><a href={import.meta.env.BASE_URL}>返回問卷 / Survey</a></header><main className="admin-shell">
    <div className="admin-heading"><div><p className="eyebrow">SIX DEGREES · RESEARCH</p><h1>答卷整理</h1><p>完成的答卷會自動寄到 jdiaoad@connect.ust.hk。此頁可整理另外保留的 JSON 備份並匯出合併 CSV。</p></div></div>
    <div className="local-notice"><strong>這是本機備份整理頁，不會自動讀取郵箱。</strong>正式收件請查看研究者郵箱。此頁匯入的資料只保存在此瀏覽器，請保留原始 JSON 檔案。<br/>Completed responses are emailed to the researcher. This page processes backup files on this device and does not read the inbox.</div>
    <section className="admin-box"><h2>匯入答卷 / Import responses</h2><label className="import-label">選擇一份或多份 JSON 答卷<input type="file" accept=".json,application/json" multiple onChange={e => { void importFiles(e.target.files); e.target.value = ""; }}/></label><p>會檢查 30 題答案、組別與填答模式，並按填答編號去除完全相同的重複檔案。</p>{message && <p role="status">{message}</p>}{error && <p className="error" role="alert">{error}</p>}</section>
    <div className="admin-tabs"><button className={mode === "live" ? "active" : ""} onClick={() => setMode("live")}>正式答卷 / Main</button><button className={mode === "pretest" ? "active" : ""} onClick={() => setMode("pretest")}>預試 / Pretest</button></div>
    <div className="stat-grid"><div className="stat"><span>目前模式答卷</span><strong>{selected.length}</strong></div><div className="stat"><span>全部匯入答卷</span><strong>{records.length}</strong></div><div className="stat"><span>已覆蓋實驗組別</span><strong>{new Set(selected.map(r => r.assignment.group)).size} / 8</strong></div></div>
    <div className="download-actions"><button className="primary" disabled={!selected.length} onClick={() => downloadText(recordsToCsv(selected), "CDC_" + mode + "_responses.csv", "text/csv;charset=utf-8")}>匯出目前模式 CSV</button><button className="secondary" disabled={!records.length} onClick={() => downloadText(JSON.stringify(records, null, 2), "CDC_all_imported_records.json", "application/json")}>下載全部 JSON 備份</button></div>
    <section className="admin-box"><h2>八組答卷數 / Experimental groups</h2><div className="table-wrap"><table><thead><tr><th>組別 / Group</th><th>份數 / Count</th></tr></thead><tbody>{Array.from({ length: 8 }, (_, i) => <tr key={i}><td>{i + 1}</td><td>{selected.filter(r => r.assignment.group === i + 1).length}</td></tr>)}</tbody></table></div></section>
  </main></div>;
}
createRoot(document.getElementById("root")!).render(<React.StrictMode><Researcher/></React.StrictMode>);
