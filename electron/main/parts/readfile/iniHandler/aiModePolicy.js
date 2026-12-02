const policy = require('../../../../../src/aiModePolicy.json');
const client = require('../../../../../src/laravelApiClient');

// AI設定の読込・保存時に伴走ナビ用の権限制限を適用するかを切り替える。
// true : Laravelへ現在の利用者を問い合わせ、管理ロール以外はLaravelApiへ固定する。
// false: ロール判定を行わず、allowedModes内の設定値をそのまま使用する。
// renderer側の同名定数も必ず同じ値にすること。
const BANSO_ROLE = false;

async function enforceAiMode(data) {
  const requested = data?.apiSettings?.useAI;
  let useAI = policy.defaultMode;

  if (!BANSO_ROLE) {
    useAI = policy.allowedModes.includes(requested)
      ? requested
      : policy.defaultMode;
  } else if (
    policy.allowedModes.includes(requested) &&
    requested !== policy.defaultMode &&
    client.getAccessToken?.()
  ) {
    try {
      const result = await client.me();
      const user = result?.user ?? result?.data?.user;
      if (result?.success === true && policy.managementRoles.includes(user?.role_code)) {
        useAI = requested;
      }
    } catch {
      // 認証できない場合はデフォルトのAIを使用する。
    }
  }

  return { ...data, apiSettings: { ...data?.apiSettings, useAI } };
}

module.exports = { enforceAiMode };
