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

async function manageHandler(_event, payload = {}) {
  const fallback = "TypingLand管理操作に失敗しました。";
  try {
    const base = "/child-typing-land-management";
    const op = payload.op;
    const params = {};
    if (op !== "catalog" || payload.facility_id != null) params.facility_id = integer(payload.facility_id, "施設ID", 2147483647);
    const child = value => value == null ? null : integer(value, "児童ID", 2147483647);
    const ids = () => {
      if (!Array.isArray(payload.facility_ids) || !payload.facility_ids.length || payload.facility_ids.length > 100) throw new Error("施設を選択してください。");
      return [...new Set(payload.facility_ids.map(v => integer(v, "施設ID", 2147483647)))];
    };
    const name = () => { const v = String(payload.name ?? "").trim(); if (!v || v.length > 100) throw new Error("名前が不正です。"); return v; };
    let run;
    if (op === "catalog") run = () => laravelApiClient.get(base + "/catalog", {params});
    else if (op === "list") { if (payload.children_id != null) params.children_id = child(payload.children_id); run = () => laravelApiClient.get(base + "/accounts", {params}); }
    else if (op === "list_all") {
      params.scope = "facility_accounts";
      run = () => laravelApiClient.get(base + "/accounts", {params});
    }
    else if (op === "records") {
      const id = integer(payload.id, "利用者ID", 4294967295);
      if (payload.children_id != null) params.children_id = child(payload.children_id);
      params.section = payload.section ?? "learning";
      if (!["learning", "stages"].includes(params.section)) throw new Error("表示項目が不正です。");
      params.page = integer(payload.page ?? 1, "ページ", 1000000);
      params.per_page = 50;
      if (payload.include_save_text === true) params.include_save_text = 1;
      run = () => laravelApiClient.get(base + "/accounts/" + id + "/records", {params});
    }
    else if (op === "create") { const body = {...params, children_id:child(payload.children_id), name:name(), facility_ids:ids()}; run = () => laravelApiClient.post(base + "/accounts", body); }
    else if (["name","facilities","activate","deactivate","bind"].includes(op)) {
      const id = integer(payload.id, "利用者ID", 4294967295);
      const body = {...params, expected_children_id:child(payload.expected_children_id)};
      if (op === "name") body.name = name();
      if (["facilities","activate"].includes(op)) body.facility_ids = ids();
      if (op === "bind") body.children_id = integer(payload.children_id, "児童ID", 2147483647);
      run = () => laravelApiClient.patch(base + "/accounts/" + id + "/" + op, body);
    } else throw new Error("不明な操作です。");
    const result = await executeAuthenticatedOperation(run, fallback);
    if (result?.success === false) return result;
    if (result?.success !== true || !result.data) throw new Error("管理APIの応答が不正です。");
    if (op === "list_all" && (result.data.scope !== "facility_accounts" ||
        result.data.facility_id !== params.facility_id || !Array.isArray(result.data.accounts))) {
      throw new Error("施設別アカウント一覧APIを更新してください。");
    }
    return {success:true,data:result.data};
  } catch (error) { return formatError(error, fallback); }
}
module.exports = { getRecordsHandler, manageHandler };
