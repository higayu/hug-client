import policy from '../../../src/aiModePolicy.json'

export const FORCED_AI_MODE = policy.defaultMode

// AI種別の選択に伴走ナビ用の権限制限を適用するかを切り替える。
// true : Laravelの認証状態と管理ロールを確認し、権限がなければLaravelApiへ固定する。
// false: ロール判定を行わず、allowedModes内のAIをすべての利用者が選択できる。
// Electron側の同名定数も必ず同じ値にすること。
const BANSO_ROLE = false;

export function canChooseAiMode(auth) {
  if (!BANSO_ROLE) return true

  return auth?.authenticated === true &&
    auth?.hasAccessToken === true &&
    auth?.status !== 'loading' &&
    policy.managementRoles.includes(auth?.user?.role_code)
}

export function resolveAiMode(auth, requested) {
  return canChooseAiMode(auth) && policy.allowedModes.includes(requested)
    ? requested
    : FORCED_AI_MODE
}

export const selectCanChooseAiMode = (state) => canChooseAiMode(state.auth)
