import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  subscribeRecordSubmissionRules, getRecordSubmissionRulesVersion,
  getRecordSubmissionRulesError, loadRecordSubmissionRules, getRecordSubmissionWarning,
} from './index.js'

export function useRecordSubmissionWarning(fields, active = true) {
  useSyncExternalStore(subscribeRecordSubmissionRules, getRecordSubmissionRulesVersion)
  useEffect(() => {
    if (active) void loadRecordSubmissionRules().catch(() => {})
  }, [active])
  return active ? getRecordSubmissionWarning(fields) : ''
}

export function RecordSubmissionRulesRetry() {
  useSyncExternalStore(subscribeRecordSubmissionRules, getRecordSubmissionRulesVersion)
  const [busy, setBusy] = useState(false)
  if (!getRecordSubmissionRulesError()) return null
  const retry = async () => {
    setBusy(true)
    try { await loadRecordSubmissionRules() } catch { /* The warning retains the error. */ }
    finally { setBusy(false) }
  }
  return <button type="button" disabled={busy} onClick={retry} className="rounded border px-3 py-1 text-sm disabled:opacity-50">{busy ? '取得中…' : 'チェックワードを再取得'}</button>
}
