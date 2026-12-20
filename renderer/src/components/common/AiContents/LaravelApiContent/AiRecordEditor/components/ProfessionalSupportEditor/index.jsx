import React, { useState, useId } from "react";
import { useAppState } from "@/AppStateContext";
import { useSelector } from "react-redux";
import { selectSpaceChildId, selectSpace } from "@/store/workSpaceSelectors.js";
import ChildSupportPlanTabs from "../ChildSupportPlanTabs";
import MemoInputBoxAPI from "@/components/common/AiContents/common/MemoInputBoxAPI";

export default function ProfessionalSupportEditor({
  spaceId,
  sendPrompt,
  aiName = "AI",
  promptKey = "professional1",
  renderResultArea = null,
  resultAreaLabel = "API 返却値（専門1）",
  laravelApiResults = {},
  memoContextKey,
  aiBusy = false,
  sendDisabled = false,
  isExpanded,
  defaultExpanded = false,
  onExpandedChange,
}) {
  const { PROMPTS, attendanceData } = useAppState();
  const selectedChildId = useSelector(selectSpaceChildId(spaceId));
  const selectedSpace = useSelector(selectSpace(spaceId));
  const attendanceList = Array.isArray(attendanceData)
    ? attendanceData
    : Array.isArray(attendanceData?.data) ? attendanceData.data : [];
  const attendanceItem = attendanceList.find((item) =>
    String(item?.children_id ?? item?.child_id ?? item?.id ?? "") === String(selectedChildId ?? "")
  );
  const selectedChildName = selectedSpace?.childName ?? attendanceItem?.children_name ?? attendanceItem?.name ?? "";
  const contentId = useId();
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const [localSending, setLocalSending] = useState(false);
  const sending = localSending || aiBusy;
  const isControlled = isExpanded !== undefined;
  const expanded = isControlled ? isExpanded : internalExpanded;
  const text1 = PROMPTS?.[promptKey]?.content ?? PROMPTS?.professional1?.content ?? "";

  function toggleExpanded() {
    const next = !expanded;
    if (!isControlled) setInternalExpanded(next);
    onExpandedChange?.(next);
  }

  const handleSendPrompt = async (memoText) => {
    if (!selectedChildId || !memoText.trim() || sending || sendDisabled) return;
    setLocalSending(true);
    try {
      await sendPrompt({
        textValue: `${text1}\n\n\n${memoText}`,
        prompt: text1,
        message: memoText,
        promptKey,
        childId: selectedChildId,
      });
    } catch {
      // LaravelApiContent displays the failure toast.
    } finally {
      setLocalSending(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-2 p-3">
      <MemoInputBoxAPI
        key={memoContextKey}
        apiResult={laravelApiResults[promptKey]}
        aiName={aiName}
        onSendMemo={handleSendPrompt}
        sending={sending}
        sendDisabled={sendDisabled}
        resultArea={renderResultArea?.({ promptKey, label: resultAreaLabel })}
        childId={selectedChildId}
        childName={selectedChildName}
        spaceId={spaceId}
        memoType={2}
        label="一時メモ２（AI送信内容）"
        minHeight={200}
      >
        <ChildSupportPlanTabs
          spaceId={spaceId}
          defaultTab="notes2"
          displayMode="single"
          noteKey="notes2"
          defaultExpanded={false}
        />
        <div className="min-w-0">

          {/* 開閉ボタン */}
          <button
            type="button"
            onClick={toggleExpanded}
            aria-expanded={expanded}
            aria-controls={contentId}
            title={
              expanded
                ? "プロンプトを折りたたむ"
                : "プロンプトを展開する"
            }
            className="
              flex items-center gap-1
              rounded px-1 py-0.5
              font-semibold
              transition-colors
              bg-gray-100
              hover:bg-gray-200
            "
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className={`
                h-4 w-4 shrink-0
                transition-transform duration-200
                motion-reduce:transition-none
                ${expanded ? "rotate-180" : ""}
              `}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>

            <span>
              専門的支援プロンプト（計画を使った文章生成）
            </span>
          </button>

          {/* テキストエリア開閉領域 */}
          <div
            id={contentId}
            aria-hidden={!expanded}
            className={`
              grid
              transition-[grid-template-rows]
              duration-200 ease-in-out
              motion-reduce:transition-none
              ${
                expanded
                  ? "grid-rows-[1fr]"
                  : "grid-rows-[0fr]"
              }
            `}
          >
            <div className="min-h-0 min-w-0 overflow-hidden">
              <div className="pt-1">
                <textarea
                  aria-label="専門的支援プロンプト（計画を使った文章生成）"
                  tabIndex={expanded ? 0 : -1}
                  className="
                    block w-full h-20
                    bg-gray-900 text-white
                    rounded p-2
                  "
                  value={text1}
                  readOnly
                />
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs text-gray-600">
          保存済みの専門的支援計画とプロンプトを使い、文章を生成します。
        </p>
      </MemoInputBoxAPI>
    </div>
  );
}
