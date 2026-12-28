// 既知の保存失敗候補を検知するための補助チェック。
// WAF の検知判定そのものではなく、入力内容を変更したり、エンコードしたりしない。
let rules = null
let loadError = ''
let version = 0
let latestRequest = 0
const listeners = new Set()
export const subscribeRecordSubmissionRules = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const getRecordSubmissionRules = () => rules
export const getRecordSubmissionRulesError = () => loadError
export const getRecordSubmissionRulesVersion = () => version
function changed() {
  version++
  for (const listener of listeners) listener()
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function compileRecordSubmissionRules(rows) {
  if (!Array.isArray(rows)) throw new Error('チェックワードの応答が正しくありません。')
  return rows.filter(row => row?.is_active === true || row?.is_active === 1).map(row => {
    if (typeof row.keyword !== 'string' || !row.keyword.length ||
        !['contains', 'exact', 'word', 'regex'].includes(row.match_type) ||
        ![true, false, 0, 1].includes(row.case_sensitive) || row.id == null) {
      throw new Error('チェックワードの設定が正しくありません。管理者に確認してください。')
    }
    const literal = escapeRegex(row.keyword)
    const source = row.match_type === 'regex' ? row.keyword
      : row.match_type === 'exact' ? `^(?:${literal})$(?![\\s\\S])`
      : row.match_type === 'word' ? `(?<![\\p{L}\\p{N}_])(?:${literal})(?![\\p{L}\\p{N}_])`
      : literal
    let pattern
    try {
      pattern = new RegExp(source, row.case_sensitive ? 'gu' : 'giu')
      if (pattern.test('')) throw new Error('empty match')
      pattern.lastIndex = 0
    } catch {
      throw new Error('チェックワードの正規表現を利用できません。管理者に確認してください。')
    }
    return {
      id: row.id,
      label: row.description || `チェックワード（ID: ${row.id}）`,
      keyword: row.keyword,
      matchType: row.match_type,
      caseSensitive: Boolean(row.case_sensitive),
      pattern,
    }
  })
}

export async function loadRecordSubmissionRules() {
  const request = ++latestRequest
  try {
    const api = globalThis.window?.electronAPI?.laravel_wafCheckKeywords_list
    if (!api) throw new Error('チェックワード取得機能を利用するにはアプリを再起動してください。')
    const response = await api()
    if (response?.success !== true) throw new Error('チェックワードを取得できませんでした。再取得してください。')
    const next = compileRecordSubmissionRules(response.data)
    if (request === latestRequest) {
      rules = next
      loadError = ''
      changed()
    }
    return next
  } catch (error) {
    if (request === latestRequest) {
      rules = null
      loadError = error.message
      changed()
    }
    throw error
  }
}

export async function fetchAndAssertRecordSubmissionAllowed(fields) {
  const latest = await loadRecordSubmissionRules()
  const warning = getRecordSubmissionWarning(fields, latest)
  if (warning) throw new Error(warning)
}

export function findRecordSubmissionIssues(fields, activeRules = rules) {
  if (activeRules === null) throw new Error(loadError || 'チェックワードを取得してください。')
  const issues = []
  for (const { label, value } of fields) {
    if (typeof value !== 'string') continue
    for (const rule of activeRules) {
      let first = null
      let count = 0
      for (const match of value.matchAll(rule.pattern)) {
        if (!first) first = match
        count += 1
      }
      if (!first) continue
      const lines = value.slice(0, first.index).split(/\r\n|\r|\n/)
      issues.push({
        field: label,
        ruleId: rule.id,
        label: rule.label,
        line: lines.length,
        column: Array.from(lines.at(-1)).length + 1,
        count,
      })
    }
  }
  return issues
}

export function getRecordSubmissionWarning(fields, activeRules = rules) {
  if (activeRules === null) return loadError || 'チェックワードを取得中です。'
  const issues = findRecordSubmissionIssues(fields, activeRules)
  if (!issues.length) return ''
  const details = issues.map(issue =>
    `${issue.field}の${issue.line}行${issue.column}文字目：${issue.label}${issue.count > 1 ? `（計${issue.count}件）` : ''}`
  ).join('／')
  // 本文・検知した実際の文字列はエラーやログに含めない。
  return `保存が拒否される可能性のある文字列を検知しました。 ${details}。入力内容を確認・修正してください（自動変更は行いません）。`
}

export function assertRecordSubmissionAllowed(fields) {
  const warning = getRecordSubmissionWarning(fields)
  if (warning) throw new Error(warning)
}

export function getPersonalRecordSubmissionFields({ existingText, newText, saveMode, hasExistingRecord }) {
  // 上書き時の既存本文は参考表示であり、送信対象ではない。
  return [
    ...(hasExistingRecord && saveMode === 'overwrite' ? [] : [{ label: '個人記録（記入済み）', value: existingText }]),
    { label: '呼び出し元の記録', value: newText },
  ]
}

export function getProfessionalSupportSubmissionFields(data = {}) {
  return [
    { label: '項目名', value: data.title },
    { label: '記録内容', value: data.contents },
  ]
}
