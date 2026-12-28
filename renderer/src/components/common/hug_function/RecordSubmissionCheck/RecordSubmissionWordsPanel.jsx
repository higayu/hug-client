import { useSyncExternalStore } from 'react'
import {
  getRecordSubmissionRules,
  getRecordSubmissionRulesError,
  getRecordSubmissionRulesVersion,
  subscribeRecordSubmissionRules,
} from './index.js'

const MATCH_LABELS = {
  contains: '部分一致',
  exact: '完全一致',
  word: '単語一致',
  regex: '正規表現',
}

export default function RecordSubmissionWordsPanel() {
  useSyncExternalStore(subscribeRecordSubmissionRules, getRecordSubmissionRulesVersion)
  const rules = getRecordSubmissionRules()
  const error = getRecordSubmissionRulesError()

  return (
    <details className="shrink-0 rounded-lg border border-amber-300 bg-amber-50 text-slate-900">
      <summary className="cursor-pointer px-3 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600">
        保存に引っかかる可能性のあるワード{rules !== null && `（${rules.length}件）`}
      </summary>
      <div className="max-h-48 overflow-y-auto border-t border-amber-200 px-3 py-2 text-sm">
        {error ? (
          <p role="status">一覧を取得できません。「チェックワードを再取得」を押してください。</p>
        ) : rules === null ? (
          <p role="status">チェックワードを取得中です。</p>
        ) : rules.length === 0 ? (
          <p>登録されている有効なチェックワードはありません。</p>
        ) : (
          <ul className="divide-y divide-amber-200">
            {rules.map(rule => (
              <li key={rule.id} className="space-y-1 py-2 first:pt-0 last:pb-0">
                <code className="block whitespace-pre-wrap break-all rounded bg-white px-2 py-1 font-mono text-sm">{rule.keyword}</code>
                <p className="break-words text-xs text-slate-700">{rule.label}</p>
                <p className="text-xs text-slate-600">
                  {MATCH_LABELS[rule.matchType]} ／ {rule.caseSensitive ? '大文字・小文字を区別する' : '大文字・小文字を区別しない'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}
