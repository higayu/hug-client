import { notifySettingsChanged } from '@/hooks/useSettingsRevision'
import { useEffect, useRef, useState } from 'react'
import SideBar from './SideBar'
import DetailPage from './DetailPage'

const button = 'rounded border border-gray-300 px-3 py-1 disabled:opacity-50'
const input = 'rounded border border-gray-300 p-2 w-full'

async function api(payload) {
  const fn = window.electronAPI?.laravel_typingLand_manage
  if (!fn) throw new Error('Electronのpreloadを更新してください。')
  const result = await fn(payload)
  if (!result?.success) throw new Error(result?.message || '管理APIの処理に失敗しました。')
  return result.data
}

export default function TypingLandTab({ isActive }) {
  const [facilities, setFacilities] = useState([])
  const [facility, setFacility] = useState('')
  const [catalog, setCatalog] = useState(null)
  const [mode, setMode] = useState('children')
  const [child, setChild] = useState('')
  const [selected, setSelected] = useState(null)
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState(null)
  const [all, setAll] = useState(null)
  const [candidate, setCandidate] = useState('')
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const writing = useRef(false)
  const catalogKey = `${facility}:${version}`
  const groupKey = `${facility}:${child}:${version}`
  const children = catalog?.key === catalogKey ? catalog.children : []
  const data = group?.key === groupKey ? group.data : null
  const unassigned = group?.key === groupKey ? group.unassigned : []
  const accounts = all?.key === catalogKey ? all.accounts : null
  const needGroup = mode === 'children' || selected !== null

  useEffect(() => {
    if (!isActive) return
    let live = true
    api({ op: 'catalog' }).then(r => {
      if (!live) return
      setFacilities(r.facilities)
      setFacility(v => r.facilities.some(f => String(f.id) === v) ? v : String(r.facilities[0]?.id ?? ''))
    }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [isActive])

  useEffect(() => {
    if (!isActive || !facility) return
    let live = true
    api({ op: 'catalog', facility_id: facility }).then(r => {
      if (live) setCatalog({ key: catalogKey, children: r.children })
    }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [facility, isActive, catalogKey])

  useEffect(() => {
    if (!isActive || !facility || mode !== 'saves') return
    let live = true
    api({ op: 'list_all', facility_id: facility }).then(r => {
      if (live) setAll({ key: catalogKey, accounts: r.accounts })
    }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [facility, isActive, mode, catalogKey])

  useEffect(() => {
    if (!isActive || !facility || !needGroup) return
    let live = true
    const args = { op: 'list', facility_id: facility }
    Promise.all([api({ ...args, children_id: child || null }), child && mode === 'children' ? api(args) : Promise.resolve(null)])
      .then(([r, u]) => { if (live) setGroup({ key: groupKey, data: r, unassigned: u?.accounts ?? [] }) })
      .catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [facility, child, isActive, groupKey, needGroup, mode])

  function clearSelection() {
    setSelected(null); setDraft(null); setCandidate(''); setError(''); setNotice('')
  }
  function chooseChild(id) {
    if (writing.current || (child === id && selected === null)) return
    clearSelection()
    setChild(id)
  }
  function chooseAccount(account) {
    if (writing.current) return
    clearSelection()
    setChild(account.children_id == null ? '' : String(account.children_id))
    setSelected(account.id)
  }
  function changeMode(value) {
    if (writing.current || value === mode) return
    clearSelection()
    setMode(value); setChild(''); setQuery('')
  }
  function changeFacility(value) {
    if (writing.current || facility === value) return
    clearSelection()
    setFacility(value); setChild(''); setQuery('')
    setCatalog(null); setGroup(null); setAll(null)
  }

  async function mutate(op, fields, followAccount = false) {
    if (writing.current) return false
    writing.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      await api({ op, facility_id: facility, ...fields })
      setDraft(null); setCandidate('')
      if (op === 'bind') {
        if (followAccount) {
          setChild(String(fields.children_id))
          setSelected(Number(fields.id))
        }
        setNotice('児童との紐付けを保存しました。使用中のアカウントは自動で切り替えません。')
      } else {
        setNotice('変更を保存しました。')
      }
      notifySettingsChanged('typingland')
      setVersion(v => v + 1)
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      writing.current = false
      setBusy(false)
    }
  }

  const account = data?.accounts.find(a => a.id === selected)
  return (
    <div className="space-y-3">
      <h2 className="text-lg font-semibold">TypingLand 児童・アカウント管理</h2>
      <p className="text-sm">使用アカウントは児童ごとに1件です。切り替えても旧セーブ・履歴は保持されます。</p>
      {error && <div role="alert" className="rounded bg-red-50 p-2 text-red-800">{error}</div>}
      {notice && <div role="status" className="rounded bg-emerald-50 p-2 text-emerald-800">{notice}</div>}
      <div className="flex gap-2">
        <select aria-label="施設" className={input} disabled={busy} value={facility} onChange={e => changeFacility(e.target.value)}>
          {facilities.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button type="button" className={button} disabled={busy} onClick={() => { setError(''); setNotice(''); setDraft(null); setVersion(v => v + 1) }}>再取得</button>
      </div>
      <div className="grid grid-cols-[minmax(180px,1fr)_minmax(0,2fr)] gap-3">
        <SideBar mode={mode} changeMode={changeMode} children={children} accounts={accounts} child={child}
          selected={selected} query={query} setQuery={setQuery} busy={busy} chooseChild={chooseChild} chooseAccount={chooseAccount} />
        {mode === 'saves' && selected === null ? (
          <p className="rounded border p-6 text-sm text-gray-600">左のセーブデータ一覧からアカウントを選択してください。</p>
        ) : (
          <DetailPage key={`${facility}:${child}:${selected ?? 'list'}`} children={children} child={child} facility={facility}
            data={data} account={account} selected={selected} chooseAccount={chooseAccount} back={clearSelection}
            busy={busy} candidate={candidate} setCandidate={setCandidate} unassigned={unassigned}
            draft={draft} setDraft={setDraft} mutate={mutate} catalogReady={catalog?.key === catalogKey} />
        )}
      </div>
    </div>
  )
}
