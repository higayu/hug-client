import React, { useEffect, useRef, useState, useId } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import groupPlanSections from "./groupPlanSections";
import "./markdown.css";
import PersonSupportPlan from "../PersonSupportPlan";
import ProfessionalPlan from "../ProfessionalPlan";
import { fetchPersonSupportPlan } from "../PersonSupportPlan/function";
import { fetchProfessionalPlan } from "../ProfessionalPlan/fetchProfessionalPlan";

// Repair the known individual-plan export: its header omits the five-domain column.
function normalizePlanMarkdown(value) {
  const lines = String(value).split(/\r?\n/);
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].includes("項目（本人のニーズ等）") ||
        !lines[i].includes("5領域との関連性等") ||
        !lines[i].includes("達成時期")) continue;
    const cells = (line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((cell) => cell.trim());
    const header = cells(lines[i]);
    if (header.length !== 4 || cells(lines[i + 1]).length !== 4) continue;
    const rows = [];
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith("|"); j++) rows.push(j);
    if (!rows.some((j) => cells(lines[j]).length === 5)) continue;
    let previous = "";
    if (!rows.every((j) => {
      const row = cells(lines[j]);
      if (row.length === 5) { previous = row[0]; return true; }
      return row.length === 4 && previous === "本人支援";
    })) continue;
    header.splice(3, 0, "5領域との関連性");
    const format = (items) => `| ${items.join(" | ")} |`;
    lines[i] = format(header);
    lines[i + 1] = format(header.map(() => "---"));
    for (const j of rows) {
      const row = cells(lines[j]);
      if (row.length === 4) row.unshift("本人支援");
      lines[j] = format(row);
    }
  }
  return lines.join("\n");
}

// React StrictMode の effect 再実行や同一児童の複数パネル表示での重複取得を防ぐ。
const pendingAutoFetches = new Map();

/**
 * notes が未登録のときだけ、初期表示・児童切替時に取得する。
 * 親側のデータ読み込み完了後に notesLoaded=true を渡すこと。
 * notes=null/undefined は未読込扱いにして自動取得しない。
 */
export default function PlanNotesPanel({
  childId,
  type = "individual",
  notes,
  notesLoaded = true,
  autoFetchIfEmpty = true,
  emptyText = "メモがありません",
  className = "",
  onUpdated,
  updateControl,
  facilityId,
  loadDataBase,
  isExpanded,
  defaultExpanded = true,
  onExpandedChange,
}) {
  const [localExpanded, setLocalExpanded] = useState(defaultExpanded);
  const expanded = isExpanded ?? localExpanded;
  const contentId = useId();
  function toggleExpanded() {
    const next = !expanded;
    if (isExpanded == null) setLocalExpanded(next);
    onExpandedChange?.(next);
  }
  const individual = type === "individual";
  const attemptedRef = useRef(new Set());
  const latestRef = useRef({ onUpdated, loadDataBase });
  latestRef.current = { onUpdated, loadDataBase };

  useEffect(() => {
    if (!autoFetchIfEmpty || !notesLoaded || notes == null || !childId || !facilityId) return;
    if (String(notes).trim() !== "") return;

    const key = `${type}:${facilityId}:${childId}`;
    if (attemptedRef.current.has(key)) return;
    attemptedRef.current.add(key);

    let promise = pendingAutoFetches.get(key);
    if (!promise) {
      promise = individual
        ? fetchPersonSupportPlan({ facilityId, selectChild: childId, loadDataBase: latestRef.current.loadDataBase })
        : fetchProfessionalPlan({ facilityId, childId, loadDataBase: latestRef.current.loadDataBase });
      pendingAutoFetches.set(key, promise);
      promise.finally(() => {
        if (pendingAutoFetches.get(key) === promise) pendingAutoFetches.delete(key);
      }).catch(() => {});
    }

    let active = true;
    promise.then((markdown) => {
      if (!active) return;
      latestRef.current.onUpdated?.(markdown);
      window.showInfoToast?.(`${individual ? "個別支援計画" : "専門的支援計画"}を自動取得しました`, 2500);
    }).catch((error) => {
      console.error(`[PlanNotesPanel] ${key} auto fetch failed`, error);
      if (active) window.showInfoToast?.(`計画の自動取得に失敗しました: ${error.message}`, 4000);
    });
    return () => { active = false; };
  }, [autoFetchIfEmpty, notesLoaded, notes, childId, facilityId, type, individual]);

  return (
    <section className={`w-full min-w-0 ${className}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={toggleExpanded}
          aria-expanded={expanded}
          aria-controls={contentId}
          className="bg-white p-1 flex min-w-0 items-center gap-1 rounded text-xs font-medium text-gray-700 hover:text-sky-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-500"
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${expanded ? "rotate-180" : ""}`}>
            <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {individual ? "個別支援計画" : "専門的支援計画"}
        </button>
        {updateControl !== undefined ? updateControl : individual ? (
          <PersonSupportPlan childId={childId} facilityId={facilityId} loadDataBase={loadDataBase} onUpdated={onUpdated} />
        ) : (
          <ProfessionalPlan childId={childId} facilityId={facilityId} loadDataBase={loadDataBase} onUpdated={onUpdated} />
        )}
      </div>
      <div
        id={contentId}
        aria-hidden={!expanded}
        className={`grid transition-[grid-template-rows] duration-200 ease-in-out motion-reduce:transition-none ${expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="plan-notes-markdown max-h-96 overflow-auto rounded bg-gray-700 p-3 text-xs text-white">
            {notes ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeRaw, rehypeSanitize, groupPlanSections]}
                components={{
                  table: ({ node, ...props }) => (
                    <div className="plan-notes-table-scroll">
                      <table {...props} />
                    </div>
                  ),
                }}
              >
                {individual ? normalizePlanMarkdown(notes) : String(notes)}
              </ReactMarkdown>
            ) : emptyText}
          </div>
        </div>
      </div>
    </section>
  );
}
