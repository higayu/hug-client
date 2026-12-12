// main/parts/handlers/laravelAuthHandler/recordTypes/index.js
const laravelApiClient = require("../../../../../../src/laravelApiClient");
const { executeAuthenticatedOperation } = require("../auth/authenticated");
const { formatError, unwrapData } = require("../auth/utils");

async function getAllHandler(_event, params = {}) {
  try {
    const result = await executeAuthenticatedOperation(
      () => laravelApiClient.get("/record-type-categories"),
      "課題分類一覧の取得に失敗しました。"
    );

    if (result?.success === false) return result;
    const data = unwrapData(result);
    if (!Array.isArray(data)) {
      return {
        success: false,
        connected: true,
        message: "課題分類一覧の応答形式が正しくありません。",
        data: null,
        meta: { authenticated: true },
        error: { code: "INVALID_RECORD_TYPE_CATEGORIES_RESPONSE" },
      };
    }
    return {
      success: true,
      connected: true,
      message: "課題分類一覧を取得しました。",
      data,
      meta: {
        ...(result?.meta ?? {}),
        authenticated: true,
      },
      error: null,
    };
  } catch (error) {
    return formatError(error, "課題分類一覧の取得に失敗しました。");
  }
}

module.exports = { getAllHandler };
