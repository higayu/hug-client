const wafCheckKeywords = require('./wafCheckKeywords');
const promptHistories = require("./promptHistories");
// main/parts/handlers/laravelAuthHandler/index.js

const auth = require("./auth");
const tempNotes = require("./tempNotes");
const procedures = require("./procedures");
const managers2 = require("./managers2");
const children = require("./children");
const typingLand = require("./typingLand");
const aiChat = require("./aiChat");
const aiRecordEditer = require("./aiRecordEditer");
const healthAnalysis = require("./healthAnalysis");
const webAutomationV2 = require("./webAutomationV2");
const troubleshootingKnowledge = require("./troubleshootingKnowledge");
const inquiries = require("./inquiries");
const personalRecordSyncs = require("./personalRecordSyncs");
const recordTypes = require("./recordTypes");
const recordTypeCategories = require("./recordTypeCategories");
const laravelApiClient = require("../../../../../src/laravelApiClient");

/**
 * このファイルで登録するIPCチャンネル。
 */
const IPC_CHANNELS = [
  'laravel:waf-check-keywords:list',
  "laravel:ai-prompt-histories:list",
  "laravel:ai-prompt-histories:show",
  "laravel:ai-prompt-histories:restore",
  // ============================================================
  // 認証関連
  // ============================================================

  "laravel-auth-login",
  "laravel-auth-me",
  "laravel-auth-logout",
  "laravel:connection:check",

  // ============================================================
  // 全テーブル取得
  // ============================================================

  "laravel-fetch-table-all",
  "laravel-fetch-role-tables",
  "laravel:record-types:list",
  "laravel:record-type-categories:list",
  "laravel:typing-land:records",
  "laravel:typing-land:manage",

  // ============================================================
  // 一時メモ
  // ============================================================

  "laravel:procedure:upsert-temp-notes-all",
  "laravel:procedure:upsert-temp-notes-memo1",
  "laravel:procedure:upsert-temp-notes-memo2",
  "laravel:getTempNote",

  // ============================================================
  // プロシージャ実行
  // ============================================================

  "laravel:procedure:call",
  "laravel:procedure:register-facility-children",
  "laravel:procedure:register-manager-assignment",
  "laravel:procedure:sync-hug-staffs",
  "laravel:procedure:update-staff",
  "laravel:procedure:upsert-service-record",
  "laravel:procedure:upsert-service-records-bulk",
  "laravel:procedure:sync-professional-support-month",
  "laravel:procedure:get-professional-support-month",
  "laravel:procedure:get-service-record-monthly",
  "laravel:procedure:get-child-kadai-graph",
  "laravel:procedure:upsert-child-kadai-graph",
  "laravel:child-record:delete",
  "laravel:procedure:get-active-ai-prompt",
  "laravel:procedure:upsert-ai-prompt",
  "laravel:procedure:upsert-managers2",
  "laravel:ai-chat:message",
  "laravel:ai-chat:models",
  "laravel:ai-chat:select-model",
  "laravel:ai-record-editer:models",
  "laravel:ai-record-editer:fsoaip:records",
  "laravel:ai-record-editer:fsoaip:models",
  "laravel:ai-record-editer:fsoaip:generate",
  "laravel:ai:settings",
  "laravel:ai:update-default-model",
  "laravel:ai:usage-charts",
  "laravel:ai-chat:check-connection",
  "laravel:ai-record-editer:personal-record:correct",
  "laravel:ai-record-editer:personal-record:with-plan:correct",
  "laravel:ai-record-editer:professional-support:correct",
  "laravel:health-analysis:analyze",
  "laravel:health-analysis:statistics",
  "laravel:health-analysis:abnormal-children",
  "laravel:health-analysis:logs",
  "laravel:health-analysis:log-detail",

  "laravel:managers2:delete",  // 追加
  "laravel:children:update",

  // ============================================================
  // Web Automation
  // ============================================================
  "laravel:web-automation-v2:permission-profiles",
  "laravel:web-automation-v2:flow-bundle:get",
  "laravel:web-automation-v2:draft-test-bundle:get",
  "laravel:web-automation-v2:execution-log:start",
  "laravel:web-automation-v2:execution-log:finish",
  "laravel:web-automation-v2:admin:flows:list",
  "laravel:web-automation-v2:admin:flow:get",
  "laravel:web-automation-v2:admin:flow:update",
  "laravel:web-automation-v2:admin:execution-logs:list",
  "laravel:web-automation-v2:admin:execution-log:delete",

  // Q&A・障害対応ナレッジ
  "laravel:troubleshooting-knowledge:list",
  "laravel:troubleshooting-knowledge:get",
  "laravel:troubleshooting-knowledge:update",
  "laravel:inquiries:store",

  // 個人記録一括同期履歴
  "laravel:personal-record-syncs:get-month",
];

/**
 * 既存IPCハンドラーを解除する。
 *
 * 開発中のホットリロードなどで同じIPCが二重登録されることを防ぐ。
 */
function removeHandlerIfRegistered(
  ipcMain,
  channel
) {
  try {
    ipcMain.removeHandler(channel);
  } catch (error) {
    console.warn(
      `⚠️ [Laravel IPC] ハンドラー解除失敗: ${channel}`,
      error?.message ?? error
    );
  }
}

/**
 * 全テーブル取得ハンドラーを作成する。
 */
function createFetchTableAllHandler(
  fetchAllTables
) {
  return async (
    _event,
    params = {}
  ) => {
    try {
      void 0;

      const result =
        await fetchAllTables(params);

      if (result?.success) {
        void 0;
      } else {
        console.error(
          "❌ [Laravel API] fetchTableAll failed:",
          result
        );
      }

      return result;
    } catch (error) {
      console.error(
        "❌ [Laravel API] fetchTableAll error:",
        error
      );

      return auth.formatError(
        error,
        "全テーブルの取得に失敗しました。"
      );
    }
  };
}

/**
 * Laravel認証・Laravel API関連IPCを登録する。
 */
function registerLaravelAuthHandlers(
  ipcMain
) {
  if (
    !ipcMain ||
    typeof ipcMain.handle !==
      "function"
  ) {
    throw new TypeError(
      "registerLaravelAuthHandlersにはElectronのipcMainを渡してください。"
    );
  }

  /*
   * 開発時の二重登録を防止する。
   */
  for (
    const channel of IPC_CHANNELS
  ) {
    removeHandlerIfRegistered(
      ipcMain,
      channel
    );
  }

  // ============================================================
  // 認証関連
  // ============================================================

  ipcMain.handle(
    "laravel-auth-login",
    auth.loginHandler
  );

  ipcMain.handle(
    "laravel-auth-me",
    auth.meHandler
  );

  ipcMain.handle(
    "laravel-auth-logout",
    auth.logoutHandler
  );

  ipcMain.handle(
    "laravel:connection:check",
    async () => laravelApiClient.checkConnection()
  );

  // ============================================================
  // 全テーブル取得
  // ============================================================

  const fetchTableAllHandler =
    createFetchTableAllHandler(
      auth.fetchAllTables
    );

  ipcMain.handle(
    "laravel-fetch-table-all",
    fetchTableAllHandler
  );

  // 権限マスタの読み取り専用取得。既存の認証付き一括APIを使用し、
  // Laravelが許可した範囲だけを返す（Electron側で対象範囲を拡張しない）。
  ipcMain.handle("laravel-fetch-role-tables", async (_event, params = {}) => {
    const result = await fetchTableAllHandler(_event, params);
    if (!result?.success) return result;

    const keys = ["companies", "roles", "company_roles", "company_staff"];
    const missing = keys.filter((key) => !Array.isArray(result.data?.[key]));
    if (missing.length > 0) {
      return {
        success: false,
        connected: true,
        message: `Laravel APIの権限テーブルが不足しています: ${missing.join(", ")}`,
        data: null,
        meta: { authenticated: true },
        error: { code: "MISSING_ROLE_TABLES", missingTables: missing },
      };
    }

    return {
      ...result,
      data: Object.fromEntries(keys.map((key) => [key, result.data[key]])),
      meta: { ...result.meta, tableCount: keys.length },
    };
  });

  ipcMain.handle("laravel:typing-land:records", typingLand.getRecordsHandler);
  ipcMain.handle("laravel:typing-land:manage", typingLand.manageHandler);
  ipcMain.handle("laravel:record-type-categories:list", recordTypeCategories.getAllHandler);
  // 施設指定の課題タイプ一覧を個別取得
  ipcMain.handle(
    "laravel:record-types:list",
    recordTypes.getAllHandler
  );

  // ============================================================
  // 個人記録一括同期履歴
  // ============================================================

  ipcMain.handle(
    "laravel:personal-record-syncs:get-month",
    personalRecordSyncs.getMonthHandler
  );

  // ============================================================
  // 一時メモ関連
  // ============================================================

  ipcMain.handle(
    "laravel:procedure:upsert-temp-notes-all",
    tempNotes.saveAllHandler
  );

  ipcMain.handle(
    "laravel:procedure:upsert-temp-notes-memo1",
    tempNotes.saveMemo1Handler
  );

  ipcMain.handle(
    "laravel:procedure:upsert-temp-notes-memo2",
    tempNotes.saveMemo2Handler
  );

  /*
   * 読み込みは既存のGET APIを使用する。
   */
  ipcMain.handle(
    "laravel:getTempNote",
    tempNotes.getHandler
  );

  // ============================================================
  // プロシージャ実行
  // ============================================================

  /**
   * 汎用プロシージャ呼び出し。
   */
  ipcMain.handle(
    "laravel:procedure:call",
    procedures.callHandler
  );

  /**
   * 児童と施設の一括同期。
   */
  ipcMain.handle(
    "laravel:procedure:register-facility-children",
    procedures
      .registerFacilityChildrenHandler
  );

  /**
   * 児童、施設、担当職員の一括登録。
   *
   * SQL procedure:
   * register_manager_assignment
   */
  ipcMain.handle(
    "laravel:procedure:register-manager-assignment",
    procedures
      .registerManagerAssignmentHandler
  );

  /**
   * 職員情報の同期。
   */
  ipcMain.handle(
    "laravel:procedure:sync-hug-staffs",
    procedures
      .syncHugStaffsHandler
  );

  ipcMain.handle(
    "laravel:procedure:update-staff",
    procedures
      .updateStaffHandler
  );

  /**
   * サービス記録の登録・更新。
   */
  ipcMain.handle(
    "laravel:procedure:upsert-service-record",
    procedures.upsertServiceRecordHandler
  );

  /**
   * 複数児童・複数日分のサービス記録を一括登録・更新。
   */
  ipcMain.handle(
    "laravel:procedure:upsert-service-records-bulk",
    procedures.upsertServiceRecordsBulkHandler
  );

  /**
   * 専門的支援 月次データ同期。
   */
  ipcMain.handle(
    "laravel:procedure:sync-professional-support-month",
    procedures.syncProfessionalSupportMonthHandler
  );

  /**
   * 専門的支援 月次比較データ取得。
   */
  ipcMain.handle(
    "laravel:procedure:get-professional-support-month",
    procedures.getProfessionalSupportMonthHandler
  );

  /**
   * 月次サービス記録の取得。
   */
  ipcMain.handle(
    "laravel:procedure:get-service-record-monthly",
    procedures
      .getServiceRecordMonthlyHandler
  );

  ipcMain.handle(
    "laravel:procedure:get-child-kadai-graph",
    procedures.getChildKadaiGraphHandler
  );

  ipcMain.handle(
    "laravel:procedure:upsert-child-kadai-graph",
    procedures.upsertChildKadaiGraphHandler
  );

  ipcMain.handle(
    "laravel:child-record:delete",
    procedures.deleteChildRecordHandler
  );

  ipcMain.handle(
    "laravel:procedure:get-active-ai-prompt",
    procedures.getActiveAiPromptHandler
  );

  ipcMain.handle(
    "laravel:procedure:upsert-ai-prompt",
    procedures.upsertAiPromptHandler
  );

  /**
   * 既存児童の担当情報を登録・更新。
   */
  ipcMain.handle(
    "laravel:procedure:upsert-managers2",
    procedures
      .upsertManagers2Handler
  );

  ipcMain.handle(
    "laravel:ai-chat:message",
    aiChat.messageHandler
  );

  ipcMain.handle("laravel:ai-record-editer:models", aiRecordEditer.modelsHandler);
  ipcMain.handle("laravel:ai-record-editer:fsoaip:records", aiRecordEditer.fsoaipRecordsHandler);
  ipcMain.handle("laravel:ai-record-editer:fsoaip:models", aiRecordEditer.fsoaipModelsHandler);
  ipcMain.handle("laravel:ai-record-editer:fsoaip:generate", aiRecordEditer.fsoaipGenerateHandler);
  ipcMain.handle("laravel:ai:settings", aiChat.settingsHandler);
  ipcMain.handle("laravel:ai-chat:models", aiChat.modelsHandler);
  ipcMain.handle("laravel:ai-chat:select-model", aiChat.selectModelHandler);
  ipcMain.handle("laravel:ai:update-default-model", aiChat.updateDefaultModelHandler);
  ipcMain.handle("laravel:ai:usage-charts", aiChat.chartsHandler);

  ipcMain.handle(
    "laravel:ai-chat:check-connection",
    aiChat.checkConnectionHandler
  );

  ipcMain.handle(
    "laravel:ai-record-editer:personal-record:correct",
    aiRecordEditer.personalHandler
  );
  ipcMain.handle("laravel:ai-record-editer:personal-record:with-plan:correct", aiRecordEditer.personalWithPlanHandler);

  ipcMain.handle(
    "laravel:ai-record-editer:professional-support:correct",
    aiRecordEditer.professionalHandler
  );

  ipcMain.handle(
    "laravel:health-analysis:analyze",
    healthAnalysis.analyzeHandler
  );

  ipcMain.handle(
    "laravel:health-analysis:statistics",
    healthAnalysis.statisticsHandler
  );

  ipcMain.handle(
    "laravel:health-analysis:abnormal-children",
    healthAnalysis.abnormalChildrenHandler
  );

  ipcMain.handle(
    "laravel:health-analysis:logs",
    healthAnalysis.logsHandler
  );

  ipcMain.handle(
    "laravel:health-analysis:log-detail",
    healthAnalysis.showLogHandler
  );

  /**
   * managers2の担当情報を削除。
   */
  ipcMain.handle(
    "laravel:managers2:delete",
    managers2.deleteHandler
  );

  ipcMain.handle(
    "laravel:children:update",
    children.updateHandler
  );

  // ============================================================
  // Web Automation
  // ============================================================

  ipcMain.handle(
    "laravel:web-automation-v2:permission-profiles",
    webAutomationV2.permissionProfilesHandler
  );
  ipcMain.handle(
    "laravel:web-automation-v2:flow-bundle:get",
    webAutomationV2.getFlowBundleHandler
  );
  ipcMain.handle(
    "laravel:web-automation-v2:draft-test-bundle:get",
    webAutomationV2.getDraftTestFlowBundleHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:execution-log:start",
    webAutomationV2.executionLogStartHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:execution-log:finish",
    webAutomationV2.executionLogFinishHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:admin:flows:list",
    webAutomationV2.adminFlowsGetAllHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:admin:flow:get",
    webAutomationV2.adminFlowGetHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:admin:flow:update",
    webAutomationV2.adminFlowUpdateHandler
  );

  ipcMain.handle(
    "laravel:web-automation-v2:admin:execution-logs:list",
    webAutomationV2.adminExecutionLogsGetAllHandler
  );
  ipcMain.handle(
    "laravel:web-automation-v2:admin:execution-log:delete",
    webAutomationV2.adminExecutionLogDeleteHandler
  );

  // ============================================================
  // Q&A・障害対応ナレッジ
  // ============================================================

  ipcMain.handle(
    "laravel:troubleshooting-knowledge:list",
    troubleshootingKnowledge.listHandler
  );

  ipcMain.handle(
    "laravel:troubleshooting-knowledge:get",
    troubleshootingKnowledge.getHandler
  );

  ipcMain.handle(
    "laravel:troubleshooting-knowledge:update",
    troubleshootingKnowledge.updateHandler
  );

  ipcMain.handle("laravel:inquiries:store", inquiries.storeHandler);

  ipcMain.handle('laravel:waf-check-keywords:list', wafCheckKeywords.listHandler);
  ipcMain.handle("laravel:ai-prompt-histories:list", promptHistories.listHandler);
  ipcMain.handle("laravel:ai-prompt-histories:show", promptHistories.showHandler);
  ipcMain.handle("laravel:ai-prompt-histories:restore", promptHistories.restoreHandler);

  void 0;
}

module.exports = {
  registerLaravelAuthHandlers,

  /**
   * 旧コードとの互換用。
   */
  handleLaravelAuth:
    registerLaravelAuthHandlers,
};
