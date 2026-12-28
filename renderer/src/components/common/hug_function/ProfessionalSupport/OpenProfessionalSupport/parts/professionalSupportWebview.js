export const EDIT_URL = 'https://www.hug-ayumu.link/hug/wm/record_proceedings.php?mode=edit'
export function isEditPage(webview) {
  try { const u = new URL(webview.getURL()); return u.origin === new URL(EDIT_URL).origin && u.pathname === new URL(EDIT_URL).pathname && u.searchParams.get('mode') === 'edit' } catch { return false }
}
import { executeFlowV2 } from '@/components/WebAutomationV2/executeFlowV2'
import { fetchAndAssertRecordSubmissionAllowed as assertRecordSubmissionAllowed, getProfessionalSupportSubmissionFields } from '../../../RecordSubmissionCheck/index.js'
async function operate(webview, action, data) {
  if (!webview?.isConnected || !isEditPage(webview)) throw new Error('専門的支援の編集画面ではありません')
  const {childId, staffId, facilityId, dateStr, startTime, endTime, title, contents} = data
  if (['write', 'write_draft', 'draft'].includes(action)) {
    if (typeof title !== 'string' || typeof contents !== 'string') {
      throw new Error('保存前の専門的支援の項目名・記録内容を確認できません')
    }
    await assertRecordSubmissionAllowed(getProfessionalSupportSubmissionFields({ title, contents }))
  }
  const result = await executeFlowV2('professional_support_draft_save', {action, childId, staffId, facilityId, dateStr, startTime, endTime, title, contents}, {webview})
  if (!result?.ok) throw new Error('専門的支援の操作結果を確認できません')
  return result
}
export const setupProfessionalSupport = (w,d) => operate(w,'open',d)
export const readProfessionalSupport = (w,d) => operate(w,'read',d)
export const writeProfessionalSupport = (w,d) => operate(w,'write',d)
export async function clickProfessionalSupportDraft(webview, data) {
  // モーダルの古い値ではなく、現在の HUG 入力欄を取得してから保存する。
  const current = await readProfessionalSupport(webview, data)
  if (!current.facilityVerified) {
    throw new Error('施設をDOMで確認できません。HUG画面で確認して手動保存してください')
  }
  // current の値を明示して、取得できなかったときに古い本文へフォールバックしない。
  return operate(webview, 'draft', { ...data, ...current, title: current.title, contents: current.contents })
}
export const writeProfessionalSupportDraft = (w,d) => operate(w,'write_draft',d)
