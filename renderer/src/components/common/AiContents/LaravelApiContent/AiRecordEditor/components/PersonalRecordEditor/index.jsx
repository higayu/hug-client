import React, { useState } from "react";
import { useAppState } from "@/AppStateContext";
import { useToast } from "@/utils/notifications.jsx";
import { useDispatch, useSelector } from "react-redux";
import { selectSpaceChildId, selectSpaceChildName } from "@/store/workSpaceSelectors.js";
import { sendStart, sendSuccess, sendError } from "@/store/slices/sendTextSlice";
import MemoInputBoxAPI from "@/components/common/AiContents/common/MemoInputBoxAPI";
import PersonalRecordPromptSelector, {
  getPersonalRecordPromptConfig,
  DEFAULT_PERSONAL_RECORD_PROMPT_KEY,
} from "./PersonalRecordPromptSelector";
import ChildSupportPlanTabs from "../ChildSupportPlanTabs";

export default function PersonalRecordEditor({
  spaceId,
  sendPrompt,
  aiName = "AI",
  promptKey = "personal",
  renderResultArea = null,
  resultAreaLabel = "API 返却値",
  showTabButton = null,
  laravelApiResults = {},
  memoContextKey,
  aiBusy = false,
  sendDisabled = false,
}) {
  const { PROMPTS } = useAppState();
  const selectedChildId = useSelector(selectSpaceChildId(spaceId));
  const selectedChildName = useSelector(selectSpaceChildName(spaceId));
  const [selectedPromptKey, setSelectedPromptKey] = useState(DEFAULT_PERSONAL_RECORD_PROMPT_KEY);
  const dispatch = useDispatch();
  const { showErrorToast } = useToast();
  const PROMPT_KEY = "personalRecord";
  const reduxSending = useSelector((state) => state.sendText?.[PROMPT_KEY]?.sending ?? false);
  const sending = reduxSending || aiBusy;
  const useDbNote = getPersonalRecordPromptConfig(selectedPromptKey)?.useDbNote === true;

  const clickEnterButton = async (memoText) => {
    if (!memoText.trim() || sending || sendDisabled) return;
    if (!selectedChildId) {
      showErrorToast("対象児童を選択してください");
      return;
    }
    const selectedPrompt = PROMPTS?.[selectedPromptKey]?.content ?? "";
    dispatch(sendStart({ key: PROMPT_KEY }));
    try {
      await sendPrompt({
        textValue: `${selectedPrompt}\n\n\n${memoText}`,
        prompt: selectedPrompt,
        message: memoText,
        promptKey,
        childId: selectedChildId,
        personalRecordMode: useDbNote ? "with-plan" : "standard",
      });
      dispatch(sendSuccess({ key: PROMPT_KEY }));
    } catch (error) {
      dispatch(sendError({ key: PROMPT_KEY, error: error?.message ?? "送信に失敗しました" }));
    }
  };

  return (
    <div className="flex w-full flex-col gap-2 p-3">
      <MemoInputBoxAPI
        key={memoContextKey}
        apiResult={laravelApiResults[promptKey]}
        aiName={aiName}
        onSendMemo={clickEnterButton}
        sending={sending}
        sendDisabled={sendDisabled}
        resultArea={renderResultArea?.({ promptKey, label: resultAreaLabel })}
        childId={selectedChildId}
        childName={selectedChildName}
        spaceId={spaceId}
        memoType={1}
        label="一時メモ１（AI送信内容）"
        minHeight={200}
      >
        {useDbNote && (
          <ChildSupportPlanTabs
            spaceId={spaceId}
            defaultTab="notes"
            displayMode="single"
            noteKey="notes"
            defaultExpanded={false}
          />
        )}
        <PersonalRecordPromptSelector
          prompts={PROMPTS}
          selectedPromptKey={selectedPromptKey}
          onChange={setSelectedPromptKey}
          disabled={sending}
        />
        {showTabButton}
      </MemoInputBoxAPI>
    </div>
  );
}
