import { useEffect, useState } from 'react'
import OfflineRecordModal from './OfflineRecordModal'

const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const blank = (date = today()) => ({ id: crypto.randomUUID(), childId: '', childName: '', date, enteredAt: '', leftAt: '', personalNote: '', professionalNote: '', transferred: false })
const normalizeSearch = value => String(value ?? '').normalize('NFKC').replace(/\s/g, '').toLocaleLowerCase('ja')

export default function OfflineRecordContent({ FACILITY_ID, dbChildren = [], dbFacilityChildren = [], iniState, appState, STAFF_ID, dbStaffs = [] }) {
  const enabled = iniState?.appSettings?.features?.offlineRecords?.enabled !== false
  const [open, setOpen] = useState(false)
  const [records, setRecords] = useState([])
  const [pendingCount, setPendingCount] = useState(null)
  const [selectedDate, setSelectedDate] = useState(today)
  const [refresh, setRefresh] = useState(0)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const [drafts, setDrafts] = useState({})
  const [selectedChildId, setSelectedChildId] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [pendingOnly, setPendingOnly] = useState(true)
  const [childSearch, setChildSearch] = useState('')
  const dirty = Object.keys(drafts).length > 0

  useEffect(() => {
    let active = true
    setLoading(true)
    setRecords([])
    setPendingCount(null)
    setError('')
    Promise.resolve().then(async () => {
      if (!FACILITY_ID) throw new Error('施設を選択してください')
      if (!window.offlineRecords) throw new Error('記録保存機能を利用するにはアプリを再起動してください')
      const result = await window.offlineRecords.list({ facility_id: Number(FACILITY_ID), date: selectedDate })
      if (!result.success) throw new Error(result.message || result.error)
      if (active) {
        setRecords(result.data)
        setPendingCount(result.pending_count)
      }
    }).catch(e => { if (active) setError(e.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [FACILITY_ID, selectedDate, refresh])

  function change(record, key, value) {
    setDrafts(previous => ({ ...previous, [record.id]: {
      ...record, [key]: value, ...(key !== 'transferred' ? { transferred: false } : {}),
    } }))
    setMessage('')
  }
  function addRecord() {
    const child = children.find(child => String(child.id) === selectedChildId)
    if (!child || allRows.some(record => String(record.childId) === String(child.id))) return
    const record = { ...blank(selectedDate), childId: child.id, childName: child.name, personal_staff_id: Number(STAFF_ID), professional_staff_id: Number(STAFF_ID) }
    setDrafts(previous => {
      // 連続した追加操作でも、最新の未保存行を確認して重複を防ぐ。
      if (Object.values(previous).some(draft => String(draft.childId) === String(child.id) && draft.date === selectedDate)) return previous
      return { ...previous, [record.id]: record }
    })
    setSelectedChildId('')
    setMessage('児童の行を追加しました。内容を入力して行ごとに保存してください。')
  }
  function discard(id) {
    setDrafts(previous => {
      const next = { ...previous }
      delete next[id]
      return next
    })
  }
  async function save(record) {
    if (record.enteredAt && record.leftAt && record.leftAt < record.enteredAt) {
      setError('退室時刻は入室時刻以降にしてください。')
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await window.offlineRecords.save({ ...record, childId: Number(record.childId), facility_id: Number(FACILITY_ID) })
      if (!result.success) throw new Error(result.message || result.error)
      const previous = records.find(item => item.id === result.data.id)
      setPendingCount(count => count === null ? null : count + Number(!result.data.transferred) - Number(Boolean(previous && !previous.transferred)))
      setRecords(previous => [result.data, ...previous.filter(item => item.id !== result.data.id)])
      discard(record.id)
      setMessage(`${record.childName}の記録をLaravelサーバに保存しました（HUGへの送信は行っていません）`)
    } catch (e) { setError(`保存できませんでした。入力内容は画面に残っています。${e.message}`) }
    finally { setBusy(false) }
  }
  async function deleteTransferred() {
    setBusy(true)
    setDeleteConfirm(false)
    setError('')
    setMessage('')
    const targets = records.filter(record => record.transferred)
    try {
      const result = await window.offlineRecords.deleteTransferred({
        facility_id: Number(FACILITY_ID), date: selectedDate,
        records: targets.map(({ id, revision }) => ({ id, revision })),
      })
      if (!result.success) throw new Error(result.message || result.error)
      const ids = new Set(targets.map(record => record.id))
      setRecords(previous => previous.filter(record => !ids.has(record.id)))
      setMessage(`転記済みの記録を${result.data.deleted}件削除しました`)
    } catch (cause) { setError(cause.message) }
    finally { setBusy(false) }
  }
  function exportCsv() {
    const rows = [['施設ID', '児童名', '日付', '入室', '退室', '個人記録', '専門的支援加算の記録', 'HUG転記', '作成職員ID', '個人記録職員ID', '専門的支援加算職員ID', '記録ID'],
      ...records.map(r => [r.facility_id, r.childName, r.date, r.enteredAt, r.leftAt, r.personalNote, r.professionalNote, r.transferred ? '転記済み' : '未転記', r.created_staff_id, r.personal_staff_id, r.professional_staff_id, r.id])]
    const csv = rows.map(row => row.map(value => {
      const text = String(value ?? '')
      return `"${(/^[=+@\-\t\r\n]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`
    }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `HUG記録-${FACILITY_ID}-${selectedDate}.csv`
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const children = dbChildren.filter(child => dbFacilityChildren.some(row =>
    String(row.facility_id) === String(FACILITY_ID) && String(row.children_id) === String(child.id)))
  const search = normalizeSearch(childSearch)
  const matchesChild = child => [child.name, child.furigana].some(value => normalizeSearch(value).includes(search))
  const filteredChildren = children.filter(matchesChild)
  const matchingIds = new Set(filteredChildren.map(child => String(child.id)))
  const allRows = [
    ...records.map(record => drafts[record.id] || record),
    ...Object.values(drafts).filter(draft => !records.some(record => record.id === draft.id)),
  ]
  const availableChildren = filteredChildren.filter(child => !allRows.some(record => String(record.childId) === String(child.id)))
  const tableRows = allRows.filter(record =>
    (drafts[record.id] || !pendingOnly || !record.transferred) &&
    (drafts[record.id] || normalizeSearch(record.childName).includes(search) || matchingIds.has(String(record.childId))))
    .sort((a, b) => a.childName.localeCompare(b.childName, 'ja'))

  return <div style={{ display: enabled ? 'contents' : 'none' }}>
    <div className="flex shrink-0 items-center gap-3 border-b bg-amber-50 px-3 py-2 text-sm text-gray-900">
      <button type="button" className="rounded bg-amber-700 px-3 py-1 text-white" onClick={() => setOpen(true)}>HUG停止時・記録保存</button>
      <span>全日付の未転記 {pendingCount ?? '—'}件{dirty ? ' ／ 入力内容が未保存です' : ''}</span>
      {error && !open && <span role="alert">{error}</span>}
    </div>
    {open && 
      <OfflineRecordModal 
        {...{ FACILITY_ID, selectedDate, dirty, busy, loading, setSelectedDate, setSelectedChildId, setDeleteConfirm, setRefresh, childSearch, setChildSearch, error, message, selectedChildId, availableChildren, addRecord, records, exportCsv, deleteConfirm, deleteTransferred, pendingOnly, setPendingOnly, tableRows, drafts, children, appState, dbStaffs, setOpen, setError, change, save, discard }}
      />
    }
  </div>
}
