
import { useSettingsRevision } from '@/hooks/useSettingsRevision';
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useAppState } from "@/AppStateContext";
import { useSelector } from "react-redux";
import { selectSpaceChildId } from "@/store/workSpaceSelectors.js";
import { useToast } from "@/utils/notifications.jsx";
import CatLoadingDialog from "@/components/ui/CatLoadingDialog";
import PromptPanel from "./PromptPanel";
import { AiRecordEditor } from "./AiRecordEditor";
import { sendPromptToLaravelApi } from "./send/sendPromptToLaravelApi";

// ==========================================
// エラー情報の取得
// ==========================================

function getErrorDetails(error) {
  const errorData = error?.error ?? {};

  const type = String(
    error?.type ??
    errorData?.type ??
    ""
  ).toLowerCase();

  const code = String(
    error?.code ??
    errorData?.code ??
    ""
  ).toUpperCase();

  const rawStatus =
    error?.status ??
    errorData?.status ??
    error?.response?.status ??
    null;

  const status =
    rawStatus === null || rawStatus === ""
      ? null
      : Number(rawStatus);

  const message = String(
    error?.message ??
    errorData?.message ??
    ""
  );

  return {
    type,
    code,
    status: Number.isFinite(status) ? status : null,
    message,
  };
}

// ==========================================
// エラー分類
// ==========================================

function classifyError(error) {
  const { type, code, status, message } = getErrorDetails(error);

  // ------------------------------------------
  // 1. タイムアウト
  // ------------------------------------------

  if (
    type === "timeout" ||
    code === "ECONNABORTED" ||
    code === "ETIMEDOUT" ||
    /timeout of \d+ms exceeded/i.test(message)
  ) {
    return {
      type: "timeout",
      message:
        "AIからの応答が制限時間内に返りませんでした。" +
        "Laravel側では処理が継続中、または完了している可能性があります。" +
        "再送信するとAI処理が重複する可能性があります。",
    };
  }

  // ------------------------------------------
  // 2. サーバー側タイムアウト
  // ------------------------------------------

  if (
    type === "server_timeout" ||
    status === 408 ||
    status === 504
  ) {
    return {
      type: "server_timeout",
      message:
        "Laravel APIまたは接続先サーバーでタイムアウトが発生しました。" +
        "処理が完了している可能性があるため、結果を確認してください。",
    };
  }

  // ------------------------------------------
  // 3. 認証エラー
  // ------------------------------------------

  if (
    type === "authentication" ||
    status === 401 ||
    status === 403
  ) {
    return {
      type: "authentication",
      message:
        "Laravel APIの認証またはアクセス権限に問題があります。" +
        "再ログインしてからお試しください。",
    };
  }

  // ------------------------------------------
  // 4. API利用制限
  // ------------------------------------------

  if (type === "credits_exhausted" || code === "AI_CREDITS_EXHAUSTED" || status === 402) {
    return {
      type: "credits_exhausted",
      message: "有料AIの利用残高が不足しているため、文章を生成できません。管理者にAIサービスの残高・請求設定の確認を依頼してください。",
    };
  }

  if (
    type === "rate_limit" ||
    code === "AI_RATE_LIMITED" ||
    status === 429
  ) {
    return {
      type: "rate_limit",
      message:
        "AI APIへのアクセス集中、または一定時間内の利用制限に達しました。" +
        "しばらく時間をおいてからお試しください。",
    };
  }

  // ------------------------------------------
  // 5. ネットワークエラー
  // ------------------------------------------

  if (
    type === "network" ||
    [
      "ERR_NETWORK",
      "ECONNREFUSED",
      "ENOTFOUND",
      "EAI_AGAIN",
      "ECONNRESET",
    ].includes(code)
  ) {
    return {
      type: "network",
      message:
        "Laravelサーバーとの通信に失敗しました。" +
        "インターネット接続とサーバーの稼働状況を確認してください。",
    };
  }

  // ------------------------------------------
  // 6. Laravel APIエラー
  // ------------------------------------------

  if (
    type === "api_error" ||
    (status !== null && status >= 400)
  ) {
    return {
      type: "api_error",
      message:
        `Laravel APIでエラーが発生しました` +
        (status !== null ? `（HTTP ${status}）` : "") +
        "。AI文章校正の処理状況を確認してください。",
    };
  }

  // ------------------------------------------
  // 7. その他のエラー
  // ------------------------------------------

  return {
    type: "unknown",
    message: message || "AI文章校正中に予期しないエラーが発生しました。",
  };
}

// ==========================================
// メインコンポーネント
// ==========================================

export default function LaravelApiContent({
  spaceId,
  activePromptKey,
  onPromptChange,
  onPromptTabsChange,
}) {
  const modelRevision = useSettingsRevision('models');
  const apiResultId = useId();
  const {
    showSuccessToast,
    showErrorToast,
    showInfoToast,
  } = useToast();

  const { CURRENT_YMD, STAFF_ID, DATABASE_TYPE, CURRENT_DAY_OF_WEEK } = useAppState();
  const selectedChildId = useSelector(selectSpaceChildId(spaceId));
  // 他の児童・日付・職員の回答を誤ってメモに反映しない。
  const memoContextKey = JSON.stringify([
    spaceId, CURRENT_YMD, CURRENT_DAY_OF_WEEK?.weekdayId, STAFF_ID, DATABASE_TYPE, String(selectedChildId ?? ""),
  ]);
  const [resultsByContext, setLaravelApiResults] = useState({});
  const laravelApiResults = resultsByContext[memoContextKey] ?? {};

  const [selectedModelId, setSelectedModelId] = useState("");
  const [modelSettings, setModelSettings] = useState(null);
  const [modelBusy, setModelBusy] = useState(true);
  const [pendingAiRequests, setPendingAiRequests] = useState(0);
  const [modelError, setModelError] = useState("");

  const modelRequest = useRef(0);
  const loadModels = useCallback(async () => {
    const request = ++modelRequest.current;
    setModelBusy(true);
    setModelError("");
    try {
      const api = window.electronAPI?.laravel_aiRecordEditer_models;
      if (!api) throw new Error("モデル選択を利用するにはアプリを再起動してください。");
      const result = await api();
      const data = result?.data?.data ?? result?.data;
      if (!result?.success || data?.success === false || !data?.selected) {
        throw new Error(result?.message || data?.message || "AIモデルを取得できませんでした。");
      }
      if (request !== modelRequest.current) return;
      setModelSettings(data);
    } catch (error) {
      if (request === modelRequest.current) setModelError(error.message);
    } finally {
      if (request === modelRequest.current) setModelBusy(false);
    }
  }, []);

  useEffect(() => { loadModels(); return () => { modelRequest.current++; }; }, [loadModels, modelRevision, STAFF_ID]);
  useEffect(() => { setSelectedModelId(""); setModelSettings(null); }, [STAFF_ID]);

  const selectModel = (event) => setSelectedModelId(event.target.value);

  // ==========================================
  // Laravel API送信
  // ==========================================

  const sendPrompt = useCallback(
    async ({
      textValue,
      prompt,
      message,
      childId,
      personalRecordMode,
      promptKey = "personal",
    }) => {
      // ------------------------------------------
      // 送信開始通知
      // ------------------------------------------

      if (modelBusy) throw new Error("AIモデルの設定が完了するまでお待ちください。");
      setPendingAiRequests((count) => count + 1);

      try {
        // 再送信時は以前の回答を反映できないようにする。
        setLaravelApiResults((prev) => {
          const nextResults = { ...prev[memoContextKey] };
          delete nextResults[promptKey];
          return { ...prev, [memoContextKey]: nextResults };
        });
        showInfoToast("Laravel API に送信中…");
        // ------------------------------------------
        // API送信
        // ------------------------------------------

        const text = await sendPromptToLaravelApi({
          aiTypeId: selectedModelId ? Number(selectedModelId) : null,
          textValue,
          prompt,
          message,
          promptKey,
          childId,
          personalRecordMode,
        });

        // ------------------------------------------
        // 結果保存
        // ------------------------------------------

        setLaravelApiResults((prev) => ({
          ...prev,
          [memoContextKey]: { ...prev[memoContextKey], [promptKey]: text },
        }));

        // ------------------------------------------
        // クリップボードコピー
        // ------------------------------------------

        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
          }
        } catch (clipboardError) {
          console.warn(
            "[LaravelApiContent] clipboard write skipped:",
            clipboardError
          );
        }

        // ------------------------------------------
        // 正常終了通知
        // ------------------------------------------

        showSuccessToast("Laravel API の応答を取得しました");

        return true;
      } catch (error) {
        // ------------------------------------------
        // エラー分類
        // ------------------------------------------

        const classifiedError = classifyError(error);

        console.error(
          "[LaravelApiContent] send error:",
          {
            promptKey,
            errorType: classifiedError.type,
            message: error?.message,
            code: error?.code,
            status: error?.status,
            error,
          }
        );

        // ------------------------------------------
        // エラー通知
        // ------------------------------------------

        showErrorToast(classifiedError.message);

        // ------------------------------------------
        // 呼び出し元へエラーを返す
        // ------------------------------------------

        // 元のErrorに分類情報を追加する。
        // Error以外がthrowされた場合も対応する。
        const propagatedError =
          error instanceof Error
            ? error
            : new Error(classifiedError.message);

        propagatedError.type = classifiedError.type;

        if (propagatedError !== error) {
          propagatedError.originalError = error;
        }

        throw propagatedError;
      } finally {
        setPendingAiRequests((count) => Math.max(0, count - 1));
      }
    },
    [memoContextKey, modelBusy, selectedModelId, showErrorToast, showInfoToast, showSuccessToast]
  );

  // ==========================================
  // Laravel API返却値表示
  // ==========================================

  const renderLaravelApiResultArea = useCallback(
    ({ promptKey, label }) => Object.prototype.hasOwnProperty.call(laravelApiResults, promptKey) ? (
      <div className="flex flex-col gap-1">
        <label
          htmlFor={`api-result-${apiResultId}-${promptKey}`}
          className="font-bold text-gray-700 block mb-1"
        >
          {label || "Laravel API 返却値"}
        </label>

        <textarea
          className="w-full h-40 p-2 border border-indigo-200 bg-purple-200 text-gray-900 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          id={`api-result-${apiResultId}-${promptKey}`}
          disabled={pendingAiRequests > 0}
          placeholder="Laravel API の返却値がここに入ります1"
          value={laravelApiResults[promptKey] || ""}
          onChange={(e) =>
            setLaravelApiResults((prev) => ({
              ...prev,
              [memoContextKey]: { ...prev[memoContextKey], [promptKey]: e.target.value },
            }))
          }
        />
      </div>
    ) : null,
    [apiResultId, laravelApiResults, memoContextKey, pendingAiRequests]
  );

  // ==========================================
  // 画面描画
  // ==========================================

  return (
    <div className="flex flex-col items-center justify-center w-full p-2 space-y-3">
      <div className="w-full flex flex-col gap-2">
        <label className="text-sm font-bold text-gray-700">
          文書校正モデル（個人記録・専門的支援）
          <select
            className="text-black bg-white ml-2 p-2 border rounded-lg disabled:opacity-60"
            value={selectedModelId}
            disabled={modelBusy || !modelSettings}
            onChange={selectModel}
          >
            {!modelSettings && <option value="">{modelBusy ? "読み込み中…" : "取得できませんでした"}</option>}
            {modelSettings && <option value="">{modelSettings.default_model.display_name}（標準）</option>}
            {modelSettings?.models.map((model) => (
              <option key={model.id} value={model.id}>{model.display_name}（{model.provider}）</option>
            ))}
          </select>
        </label>
        <p className="text-xs text-gray-600">選択はこの画面での一時利用です。標準モデルはFilamentで設定します。</p>
        {modelError && <p role="alert" className="text-sm text-red-600">{modelError} <button type="button" disabled={modelBusy} onClick={loadModels} className="underline">再取得</button></p>}
      </div>
      <CatLoadingDialog
        open={pendingAiRequests > 0}
        title="AI文章校正中"
        message="AIからの応答を待っています。しばらくお待ちください。"
      />
      <PromptPanel
        spaceId={spaceId}
        componentMap={AiRecordEditor}
        activeKey={activePromptKey}
        onActiveKeyChange={onPromptChange}
        onTabsChange={onPromptTabsChange}
        sendPrompt={sendPrompt}
        laravelApiResults={laravelApiResults}
        memoContextKey={memoContextKey}
        aiBusy={pendingAiRequests > 0}
        sendDisabled={modelBusy}
        aiName="Laravel API"
        renderLaravelApiResultArea={renderLaravelApiResultArea}
      />
    </div>
  );
}
