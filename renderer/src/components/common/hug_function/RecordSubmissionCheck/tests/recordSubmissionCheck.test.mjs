import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import {
  findRecordSubmissionIssues,
  loadRecordSubmissionRules,
  compileRecordSubmissionRules,
  fetchAndAssertRecordSubmissionAllowed,
  getRecordSubmissionWarning,
  assertRecordSubmissionAllowed,
  getProfessionalSupportSubmissionFields,
  getPersonalRecordSubmissionFields,
} from '../index.js'

const fixtureRules = [
  { id: 'script-tag', keyword: '<\\/?script(?=[\\s/>])[^<>]*>', match_type: 'regex', case_sensitive: false, is_active: true, description: 'HTML の script タグ（開始・終了タグ）' },
  { id: 'backtick-for', keyword: '`for(?=`|[^\\S\\r\\n])[^`\\r\\n]*`', match_type: 'regex', case_sensitive: false, is_active: true, description: 'バッククォートで囲まれた for' },
]
const api = async () => ({ success: true, data: fixtureRules })
globalThis.window = { electronAPI: { laravel_wafCheckKeywords_list: api } }
await loadRecordSubmissionRules()

// 実際の HUG / DB / WebAutomationV2 には接続しない。
const mockURL = 'data:text/javascript,' + encodeURIComponent(
  'export const executeFlowV2 = (...args) => globalThis.__recordSubmissionFlowMock(...args)'
)
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@/components/WebAutomationV2/executeFlowV2' || specifier === '@/components/WebAutomationV2') {
      return { url: mockURL, shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
const personal = await import('../../PersonalRecord/OpenPersonalRecord/parts/personalRecordWebview.js')
const professional = await import('../../ProfessionalSupport/OpenProfessionalSupport/parts/professionalSupportWebview.js')
const direct = await import('../../ProfessionalSupport/ProfessionalSupportManagerPanel/postProfessionalSupportDraft.js')
const field = value => [{ label: '記録', value }]
const webview = {
  isConnected: true,
  getURL: () => 'https://www.hug-ayumu.link/hug/wm/contact_book.php?mode=edit',
}
const professionalView = {
  isConnected: true,
  getURL: () => 'https://www.hug-ayumu.link/hug/wm/record_proceedings.php?mode=edit',
}
const context = { childId: 'test', currentYmd: '2026-12-26', staffId: 'test', facilityId: 'test' }
const validData = { childId: 'test', staffId: 'test', facilityId: 'test', dateStr: '2026-12-26', title: '記録', contents: 'JavaScript を学習した。' }
function mockFlow(readResult = { found: true, value: '通常の記録。' }) {
  const calls = []
  globalThis.__recordSubmissionFlowMock = async (flow, payload, options) => {
    calls.push({ flow, payload, options })
    if (payload.action === 'read') return readResult
    return { ok: true, saved: true }
  }
  return calls
}

test('既知の保存失敗例をすべて検知する', () => {
  for (const value of ['〇〇`for`', '〇〇`for `', '〇〇`for true`', '〇〇`for 1`〇〇', '〇〇`for あ`〇〇']) {
    assert.equal(findRecordSubmissionIssues(field(value))[0]?.ruleId, 'backtick-for', value)
  }
  for (const value of ['<script>', '</script>', '<SCRIPT>', '<script type="text/javascript">']) {
    assert.equal(findRecordSubmissionIssues(field(value))[0]?.ruleId, 'script-tag', value)
  }
})

test('通常の文章、数字、記号、プログラミング用語を変更せず許可する', () => {
  const value = '寿司打（5,000円コース）で9,840円。\r\nExcel検定2級で100点。JavaScript の script タグ、for 文を学習。1 < 2。\n`const`、`format`、＜script＞'
  assert.equal(getRecordSubmissionWarning(field(value)), '')
  assert.doesNotThrow(() => assertRecordSubmissionAllowed(field(value)))
  assert.equal(findRecordSubmissionIssues(field('')).length, 0)
})

test('項目名・本文、行と文字位置、件数を表示し本文はエラーに含めない', () => {
  const rules = findRecordSubmissionIssues(getProfessionalSupportSubmissionFields({
    title: '`for`',
    contents: '通常文\r\nあ<script>\n</script>',
  }))
  assert.equal(rules.length, 2)
  assert.deepEqual(rules.map(({field, line, column, count}) => ({field, line, column, count})), [
    { field: '項目名', line: 1, column: 1, count: 1 },
    { field: '記録内容', line: 2, column: 2, count: 2 },
  ])
  const warning = getRecordSubmissionWarning(field('個人情報のダミー<script>'))
  assert.match(warning, /1行9文字目/)
  assert.doesNotMatch(warning, /個人情報のダミー|<script>/)
  // 同じ検査を複数回行っても結果が変わらない。
  assert.equal(getRecordSubmissionWarning(field('<script>')), getRecordSubmissionWarning(field('<script>')))
})

test('個人記録では追記時に既存文と追記文、上書き時に新規文だけを検査する', () => {
  const data = { existingText: '<script>', newText: '通常の記録', hasExistingRecord: true }
  assert.match(getRecordSubmissionWarning(getPersonalRecordSubmissionFields({ ...data, saveMode: 'append' })), /記入済み/)
  assert.equal(getRecordSubmissionWarning(getPersonalRecordSubmissionFields({ ...data, saveMode: 'overwrite' })), '')
  assert.match(getRecordSubmissionWarning(getPersonalRecordSubmissionFields({ ...data, saveMode: 'overwrite', newText: '<script>' })), /呼び出し元/)
})

test('個人記録の最終本文に問題があれば反映Flowを実行しない', async () => {
  const calls = mockFlow()
  await assert.rejects(personal.writePersonalRecord(webview, '既存文\n\n新しい文<script>', context), /保存が拒否/)
  assert.equal(calls.length, 0)
})

test('個人記録の正常な本文はそのまま反映する', async () => {
  const calls = mockFlow()
  const value = '既存文\n\nJavaScript の学習を行った。'
  await personal.writePersonalRecord(webview, value, context)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].payload.value, value)
  assert.equal(calls[0].options.webview, webview)
})

test('個人記録のモーダル外保存は現時点のDOMを検査し拒否候補ならdraftを呼ばない', async () => {
  const calls = mockFlow({ found: true, value: '手動で編集した<script>' })
  await assert.rejects(personal.clickPersonalRecordDraft(webview, context), /保存が拒否/)
  assert.deepEqual(calls.map(c => c.payload.action), ['read'])
})

test('個人記録の現在値が読み取れなければ保存を中止する', async () => {
  const calls = mockFlow({ found: false })
  await assert.rejects(personal.clickPersonalRecordDraft(webview, context), /入力内容を確認できません/)
  assert.deepEqual(calls.map(c => c.payload.action), ['read'])
})

test('個人記録の正常なモーダル外保存は書き戻さずdraftを1回だけ呼ぶ', async () => {
  const calls = mockFlow()
  await personal.clickPersonalRecordDraft(webview, context)
  assert.deepEqual(calls.map(c => c.payload.action), ['read', 'draft'])
})

test('専門的支援の項目名・本文をwrite / write_draftで検査する', async () => {
  const calls = mockFlow()
  for (const action of [professional.writeProfessionalSupport, professional.writeProfessionalSupportDraft]) {
    await assert.rejects(action(professionalView, { ...validData, title: '`for`' }), /項目名/)
    await assert.rejects(action(professionalView, { ...validData, contents: '<script>' }), /記録内容/)
  }
  assert.equal(calls.length, 0)
})

test('専門的支援のモーダル外保存はDOMの項目名と本文を検査する', async () => {
  for (const current of [{ title: '`for`', contents: '通常文' }, { title: '記録', contents: '<script>' }]) {
    const calls = mockFlow({ ok: true, facilityVerified: true, ...current })
    await assert.rejects(professional.clickProfessionalSupportDraft(professionalView, validData), /保存が拒否/)
    assert.deepEqual(calls.map(c => c.payload.action), ['read'])
  }
})

test('専門的支援の本文が取得できなければ古い値でdraftを呼ばない', async () => {
  const calls = mockFlow({ ok: true, facilityVerified: true, title: '記録' })
  await assert.rejects(professional.clickProfessionalSupportDraft(professionalView, validData), /確認できません/)
  assert.deepEqual(calls.map(c => c.payload.action), ['read'])
})

test('専門的支援の施設未確認時にdraftを呼ばない', async () => {
  const calls = mockFlow({ ok: true, facilityVerified: false, title: '記録', contents: '通常文' })
  await assert.rejects(professional.clickProfessionalSupportDraft(professionalView, validData), /施設をDOMで確認できません/)
  assert.deepEqual(calls.map(c => c.payload.action), ['read'])
})

test('専門的支援の正常なモーダル外保存では最新DOM値を用い、書き戻さずdraftを1回呼ぶ', async () => {
  const current = { ok: true, facilityVerified: true, title: '記録（編集後）', contents: 'HUGで更新した本文' }
  const calls = mockFlow(current)
  await professional.clickProfessionalSupportDraft(professionalView, validData)
  assert.deepEqual(calls.map(c => c.payload.action), ['read', 'draft'])
  assert.equal(calls[1].payload.title, current.title)
  assert.equal(calls[1].payload.contents, current.contents)
})

test('専門的支援の正常な保存では内容を変更せずwrite_draftを呼ぶ', async () => {
  const calls = mockFlow()
  await professional.writeProfessionalSupportDraft(professionalView, validData)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].payload.action, 'write_draft')
  assert.equal(calls[0].payload.title, validData.title)
  assert.equal(calls[0].payload.contents, validData.contents)
})

test('専門的支援の旧直接POSTもチェックし、正常なデータは送信できる', async () => {
  const calls = mockFlow()
  await assert.rejects(direct.postProfessionalSupportDraft({ ...validData, contents: '<script>' }), /保存が拒否/)
  await assert.rejects(direct.postProfessionalSupportDraft({ ...validData, title: '`for true`' }), /項目名/)
  assert.equal(calls.length, 0)
  await direct.postProfessionalSupportDraft(validData)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].payload.contents, validData.contents)
})


test('DBルールの4方式・大小文字・無効化を反映する', () => {
  const compile = (keyword, match_type, case_sensitive = false) => compileRecordSubmissionRules([
    { id: 99, keyword, match_type, case_sensitive, is_active: true },
  ])
  const hits = (text, rules) => findRecordSubmissionIssues(field(text), rules).length
  assert.equal(hits('a.b', compile('a.b', 'contains')), 1)
  assert.equal(hits('axb', compile('a.b', 'contains')), 0)
  assert.equal(hits('TEST', compile('test', 'exact')), 1)
  assert.equal(hits('test\n', compile('test', 'exact')), 0)
  assert.equal(hits('TEST', compile('test', 'exact', true)), 0)
  assert.equal(hits('for format', compile('for', 'word')), 1)
  assert.equal(hits('format', compile('for', 'word')), 0)
  assert.equal(hits('前for後', compile('for', 'word')), 0)
  assert.equal(hits('x12', compile('x[0-9]+', 'regex')), 1)
  assert.deepEqual(compileRecordSubmissionRules([{ is_active: false }]), [])
  assert.throws(() => compile('[', 'regex'), /正規表現/)
})

test('送信前に再取得し、通信失敗時はFlowを実行せず再取得で復旧する', async () => {
  const calls = mockFlow()
  const bridge = window.electronAPI
  try {
    bridge.laravel_wafCheckKeywords_list = async () => ({ success: false })
    await assert.rejects(personal.writePersonalRecord(webview, '通常文', context), /取得できません/)
    assert.equal(calls.length, 0)
    assert.match(getRecordSubmissionWarning(field('通常文')), /取得できません/)
    bridge.laravel_wafCheckKeywords_list = async () => ({ success: true, data: [] })
    await fetchAndAssertRecordSubmissionAllowed(field('<script>'))
    assert.equal(getRecordSubmissionWarning(field('<script>')), '')
    bridge.laravel_wafCheckKeywords_list = api
    await assert.rejects(fetchAndAssertRecordSubmissionAllowed(field('<script>')), /保存が拒否/)
  } finally {
    bridge.laravel_wafCheckKeywords_list = api
    await loadRecordSubmissionRules()
  }
})
