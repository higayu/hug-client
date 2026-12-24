import { useState } from 'react'
import { childName, filterAccounts, filterChildren } from '../accountManagement.mjs'

const input = 'rounded border border-gray-300 p-2 w-full'
const button = 'rounded border border-gray-300 px-2 py-2 disabled:opacity-50'
const selectedClass = active => active ? 'bg-blue-100 border-blue-500' : 'bg-white hover:bg-slate-50'

export default function SideBar({ mode, changeMode, children, accounts, child, selected, query, setQuery, busy, chooseChild, chooseAccount }) {
  const [onlyUnassigned, setOnlyUnassigned] = useState(false)
  const saves = mode === 'saves'
  const filtered = saves ? filterAccounts(accounts ?? [], children, query, onlyUnassigned) : filterChildren(children, query)
  return (
    <aside className="min-w-0 space-y-2">
      <div className="grid grid-cols-2 gap-1" aria-label="一覧切り替え">
        {[['children', '児童一覧'], ['saves', 'セーブデータ一覧']].map(([value, label]) =>
          <button type="button" key={value} aria-pressed={mode === value} className={`${button} text-sm ${selectedClass(mode === value)}`} disabled={busy} onClick={() => changeMode(value)}>{label}</button>)}
      </div>
      <input aria-label={saves ? 'セーブデータ検索' : '児童検索'} className={input}
        placeholder={saves ? '名前・児童名・IDで検索' : '児童名・IDで検索'} value={query} onChange={e => setQuery(e.target.value)} />
      {saves && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyUnassigned}
        onChange={e => setOnlyUnassigned(e.target.checked)} />児童未設定のみ</label>}
      <div className="max-h-[60vh] overflow-y-auto space-y-1">
        {!saves && <button type="button" className={`${button} w-full ${selectedClass(!child)}`} disabled={busy} onClick={() => chooseChild('')}>児童未設定</button>}
        {saves && accounts === null && <p className="p-2 text-sm text-gray-500">一覧を取得中、または取得できません。</p>}
        {filtered.map(item => {
          const active = saves ? selected === item.id : child === String(item.id)
          return <button type="button" key={item.id} aria-pressed={active} disabled={busy}
            className={`${button} w-full text-left ${selectedClass(active)}`} onClick={() => saves ? chooseAccount(item) : chooseChild(String(item.id))}>
            <span className="block break-words font-medium">{item.name} (#{item.id})</span>
            {saves && <>
              <span className="block break-words text-xs">{childName(children, item.children_id)}</span>
              <span className="block text-xs text-gray-600">{item.is_active ? '有効' : '無効'} ／ {item.revision == null ? '未保存' : '保存済み'}</span>
            </>}
          </button>
        })}
        {!filtered.length && (!saves || accounts !== null) && <p className="p-2 text-sm text-gray-500">該当するデータはありません。</p>}
      </div>
    </aside>
  )
}
