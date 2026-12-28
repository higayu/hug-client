import { executeFlowV2 } from "@/components/WebAutomationV2/executeFlowV2"
import { fetchAndAssertRecordSubmissionAllowed as assertRecordSubmissionAllowed } from '../../../RecordSubmissionCheck/index.js'
export function isPersonalRecordEditPage(webview) {
  return /(?:contact_book|record_proceedings)\.php\?[^#]*mode=edit/.test(webview.getURL())
}
export const readPersonalRecord = (webview, context = {}) => executeFlowV2('personal_record_dom_edit', { ...context, action: 'read' }, { webview })
export async function writePersonalRecord(webview, value, context = {}) {
  // 追記・上書きを反映した最終本文を検査する。
  if (typeof value !== 'string') throw new Error('保存前の個人記録の入力内容を確認できません')
  await assertRecordSubmissionAllowed([{ label: '個人記録', value }])
  return executeFlowV2('personal_record_dom_edit', { ...context, action: 'write', value }, { webview })
}

export async function clickPersonalRecordDraft(webview, context = {}) {
  // モーダルを閉じた後に HUG 側で編集された内容も、現在の DOM から読み直す。
  if (!isPersonalRecordEditPage(webview)) throw new Error('個人記録の編集画面ではありません')
  const current = await readPersonalRecord(webview, context)
  if (!current?.found || typeof current.value !== 'string') {
    throw new Error('保存前の個人記録の入力内容を確認できません')
  }
  await assertRecordSubmissionAllowed([{ label: '個人記録（HUG入力欄）', value: current.value }])
  return executeFlowV2('personal_record_dom_edit', { ...context, action: 'draft' }, { webview })
}
