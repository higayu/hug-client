import { useState } from 'react'
import { bindingPayload, childName, filterChildren } from '../accountManagement.mjs'

export default function ChildBinding({ account, children, catalogReady, busy, mutate }) {
  const [query, setQuery] = useState('')
  const [target, setTarget] = useState('')
  const candidates = filterChildren(children, query)
  const payload = catalogReady ? bindingPayload(account, target, candidates) : null
  const name = childName(children, account.children_id)
  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2" aria-label="児童の紐付け">
      <h4 className="font-semibold">児童の紐付け</h4>
      <p className="text-sm">現在：{name}</p>
      {account.children_id != null ? <p className="text-xs text-slate-600">紐付け済みです。誤った記録の混在を防ぐため、この画面から別児童に変更することはできません。</p> : <>
        <input aria-label="紐付け先児童を検索" className="w-full rounded border p-2 bg-white" placeholder="児童名・児童IDで検索"
          disabled={busy || !catalogReady} value={query} onChange={e => { setQuery(e.target.value); setTarget('') }} />
        <select aria-label="紐付け先児童" className="w-full rounded border p-2 bg-white" disabled={busy || !catalogReady}
          value={target} onChange={e => setTarget(e.target.value)}>
          <option value="">児童を選択してください</option>
          {candidates.map(c => <option key={c.id} value={c.id}>{c.name} (#{c.id})</option>)}
        </select>
        {!catalogReady ? <p className="text-xs">児童一覧を取得中、または取得できません。</p> :
          !candidates.length && <p className="text-xs">該当する児童はいません。</p>}
        <button type="button" disabled={busy || !payload} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50"
          onClick={() => {
            if (payload && window.confirm(`${account.name} (#${account.id}) を ${childName(children, payload.children_id)} (#${payload.children_id}) に紐付けますか？\n既存の使用アカウント・セーブ・履歴は保持されます。`)) {
              void mutate('bind', payload, true)
            }
          }}>児童を紐付ける</button>
        <p className="text-xs text-slate-600">児童に既存アカウントがある場合も追加できます。使用中のアカウントは自動で切り替えません。</p>
      </>}
    </section>
  )
}
