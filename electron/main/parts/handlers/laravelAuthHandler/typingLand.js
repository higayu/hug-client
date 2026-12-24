const laravelApiClient = require("../../../../../src/laravelApiClient");
const { executeAuthenticatedOperation } = require("./auth/authenticated");
const { formatError, unwrapData } = require("./auth/utils");

function integer(value, field, max) {
  if ((typeof value !== "number" && typeof value !== "string") ||
      !/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value)) ||
      Number(value) < 1 || Number(value) > max) {
    throw new Error(field + "が不正です。");
  }
  return Number(value);
}

async function getRecordsHandler(_event, payload = {}) {
  const fallback = "タイピングランドの記録取得に失敗しました。";
  try {
    const facility_id = integer(payload.facility_id, "施設ID", 2147483647);
    const children_id = integer(payload.children_id, "児童ID", 2147483647);
    const section = payload.section ?? "learning";
    if (!["learning", "stages"].includes(section)) throw new Error("表示項目が不正です。");
    const page = integer(payload.page ?? 1, "ページ", 1000000);
    const result = await executeAuthenticatedOperation(
      () => laravelApiClient.get("/child-typing-land", {
        params: { facility_id, children_id, section, page, per_page: 50 },
      }),
      fallback,
    );
    if (result?.success === false) return result;
    const data = unwrapData(result);
    if (!data || data.facility_id !== facility_id || data.children_id !== children_id ||
        data.section !== section || data.current_page !== page ||
        !["unlinked", "unsaved", "saved"].includes(data.state) ||
        !Array.isArray(data.rows)) {
      throw new Error("タイピングランドAPIの応答形式が正しくありません。");
    }
    const active = data.state !== "unlinked";
    if (active ? (data.account_status !== "active" ||
        !Number.isSafeInteger(data.typing_user_id) || data.typing_user_id < 1 ||
        data.typing_user_id > 4294967295 || !data.summary ||
        (data.state === "saved" && (!Number.isSafeInteger(data.summary.revision) || data.summary.revision < 1 ||
          !["current_facility", "other_facility"].includes(data.summary.save_origin))) ||
        (data.state === "unsaved" && (data.summary.revision !== null || data.summary.save_origin !== null || data.rows.length !== 0))) :
        (!["unregistered", "admin_required"].includes(data.account_status) ||
          data.typing_user_id !== null || data.summary !== null || data.rows.length !== 0)) {
      throw new Error("使用アカウント情報が不正です。複数所属対応APIへの更新を確認してください。");
    }
    return { success: true, data };
  } catch (error) {
    return formatError(error, fallback);
  }
}

module.exports = { getRecordsHandler };
