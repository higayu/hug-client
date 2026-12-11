import { useEffect, useMemo, useRef, useState } from 'react'
import { useAppState } from '@/AppStateContext'
import CatLoadingDialog from '@/components/ui/CatLoadingDialog'
import ModelSelector from './ModelSelector'

const today = () => new Date().toLocaleDateString('sv-SE')
const list = (value) => Array.isArray(value) ? value : []

async function request(action, payload) {
  const api = window.electronAPI?.[`laravel_fsoaip_${action}`]
  if (typeof api !== 'function') throw new Error('アプリを再起動してください。F-SOAIP APIが利用できません。')
  const result = await api(payload)
  if (!result || result.success === false) {
    throw new Error(result?.error?.message || result?.message || '処理に失敗しました。')
  }
  const data = result.data ?? result
  if (data.success === false) throw new Error(data.message || '処理に失敗しました。')
  return data
}

export default function AiFsoaipEditer() {
  const { dbFacilitys, dbChildren, dbFacilityChildren, FACILITY_ID } = useAppState()
  const [facilityId, setFacilityId] = useState(String(FACILITY_ID || ''))
  const [childId, setChildId] = useState('')
  const [startDate, setStartDate] = useState(() => `${today().slice(0, 7)}-01`)
  const [endDate, setEndDate] = useState(today)
  const [records, setRecords] = useState([])
  const [savedRecords, setSavedRecords] = useState([])
  const [view, setView] = useState('create')
  const [selected, setSelected] = useState([])
  const [results, setResults] = useState({})
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [batch, setBatch] = useState({ total: 0, completed: 0, date: '' })
  const [stopRequested, setStopRequested] = useState(false)
  const [aiTypeId, setAiTypeId] = useState('')
  const [modelReady, setModelReady] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState('')
  const stop = useRef(false)
  const busy = useRef(false)
  const revision = useRef(0)
  const mounted = useRef(true)
  const facilities = list(dbFacilitys)
  const children = useMemo(() => {
    const ids = new Set(list(dbFacilityChildren)
      .filter((row) => Number(row.facility_id) === Number(facilityId))
      .map((row) => Number(row.children_id)))
    return list(dbChildren).filter((child) => !Number(child.is_delete) && ids.has(Number(child.id)))
  }, [dbChildren, dbFacilityChildren, facilityId])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; stop.current = true; revision.current += 1 }
  }, [])
  useEffect(() => {
    if (!facilityId && facilities.length) setFacilityId(String(FACILITY_ID || facilities[0].id))
  }, [FACILITY_ID, dbFacilitys, facilityId])
  useEffect(() => {
    if (childId && !children.some((child) => String(child.id) === childId)) setChildId('')
  }, [children, childId])
  useEffect(() => {
    revision.current += 1
    setRecords([]); setSavedRecords([]); setSelected([]); setResults({}); setError(''); setSummary('')
  }, [facilityId, childId, startDate, endDate])

  const valid = facilityId && childId && startDate && endDate && startDate <= endDate
  const payload = { facility_id: Number(facilityId), child_id: Number(childId), start_date: startDate, end_date: endDate }
  const available = records.filter((record) => record.can_generate && !['done', 'skipped'].includes(results[record.id]?.status))
  const selectedRecords = available.filter((record) => selected.includes(record.id))
  const allSelected = available.length > 0 && selectedRecords.length === available.length

  async function loadRecords() {
    if (!valid || busy.current) return
    busy.current = true
    const version = revision.current
    setLoading(true); setError(''); setSummary(''); setRecords([]); setSavedRecords([]); setSelected([]); setResults({})
    try {
      const data = await request('records', payload)
      if (mounted.current && version === revision.current) {
        setRecords(data.records || [])
        setSavedRecords(data.saved_records || [])
      }
    } catch (err) {
      if (mounted.current && version === revision.current) setError(err.message)
    } finally {
      busy.current = false
      if (mounted.current) setLoading(false)
    }
  }

  async function generate() {
    if (busy.current || !selectedRecords.length || !modelReady) return
    busy.current = true; stop.current = false
    setStopRequested(false)
    setBatch({ total: selectedRecords.length, completed: 0, date: '' })
    setRunning(true); setError(''); setSummary('')
    const targets = [...selectedRecords]
    let done = 0; let failed = 0; let skipped = 0
    try {
    for (const record of targets) {
      if (stop.current) break
      setBatch({ total: targets.length, completed: done + failed + skipped, date: record.served_date })
      setResults((previous) => ({ ...previous, [record.id]: { status: 'running', text: '作成中...' } }))
      try {
        const data = await request('generate', {
          ...payload, record_id: record.id, source_hash: record.source_hash,
          ...(aiTypeId ? { ai_type_id: Number(aiTypeId) } : {}),
        })
        if (data.skipped) skipped += 1
        else done += 1
        if (mounted.current) {
          if (data.saved_record) {
            setSavedRecords((previous) => [data.saved_record, ...previous.filter((row) => row.id !== data.saved_record.id)]
              .sort((first, second) => second.served_date.localeCompare(first.served_date)))
          }
          setResults((previous) => ({ ...previous, [record.id]: {
            status: data.skipped ? 'skipped' : 'done', text: data.skipped ? data.message : '作成・保存済み', note: data.skipped ? '' : data.message,
          } }))
          setSelected((previous) => previous.filter((id) => id !== record.id))
        }
      } catch (err) {
        failed += 1
        if (mounted.current) setResults((previous) => ({ ...previous, [record.id]: { status: 'failed', text: err.message } }))
      } finally {
        if (mounted.current) setBatch({ total: targets.length, completed: done + failed + skipped, date: record.served_date })
      }
    }
    } finally {
    busy.current = false
    if (mounted.current) {
      setRunning(false)
      setSummary(`${stop.current ? '停止しました。' : '処理が完了しました。'} 作成 ${done}件 / スキップ ${skipped}件 / 失敗 ${failed}件`)
    }
  }

  }

  function requestStop() {
    stop.current = true
    setStopRequested(true)
    setSummary('処理中の1件が完了した後に停止します。')
  }

  const inputClass = 'rounded border border-gray-300 bg-white px-3 py-2 text-sm'
  return (
    <div className="h-full overflow-y-auto p-6 space-y-5">
      <CatLoadingDialog
        open={running}
        title="AIでF-SOAIPを作成しています"
        message={stopRequested ? '現在の1件が完了した後に停止します。' : `${batch.date || '準備中'} / 処理済み ${batch.completed} / ${batch.total}件`}
        progress={batch.total ? batch.completed / batch.total * 100 : null}
      >
        <button type="button" disabled={stopRequested} onClick={requestStop}
          className="mt-4 rounded border px-4 py-2 text-sm disabled:opacity-50">
          {stopRequested ? '停止待ち…' : '現在の1件が完了したら停止'}
        </button>
      </CatLoadingDialog>
      <h1 className="text-xl font-bold">F-SOAIPの手動作成</h1>
      <p className="text-sm text-gray-600">期間と児童を指定し、個人記録から作成対象を選択してください。選んだ記録ごとにF-SOAIPを作成し、下書きとして保存します。</p>
      <ModelSelector disabled={running || loading} value={aiTypeId} onChange={setAiTypeId} onReadyChange={setModelReady} />
      <fieldset disabled={running || loading} className="flex flex-wrap items-end gap-4 rounded-xl bg-white p-4 border">
        <label className="grid gap-1 text-sm">事業所
          <select className={inputClass} value={facilityId} onChange={(event) => { setFacilityId(event.target.value); setChildId('') }}>
            <option value="">選択してください</option>
            {facilities.map((facility) => <option key={facility.id} value={facility.id}>{facility.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">児童
          <select className={inputClass} value={childId} onChange={(event) => setChildId(event.target.value)}>
            <option value="">選択してください</option>
            {children.map((child) => <option key={child.id} value={child.id}>{child.name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">開始日<input className={inputClass} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
        <label className="grid gap-1 text-sm">終了日<input className={inputClass} type="date" min={startDate} value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
        <button className="rounded bg-blue-600 px-4 py-2 text-white disabled:opacity-50" disabled={!valid} onClick={loadRecords}>{loading ? '取得中...' : '記録を取得・更新'}</button>
      </fieldset>
      {startDate > endDate && <p className="text-red-600">終了日は開始日以降にしてください。</p>}
      {error && <p role="alert" className="text-red-600">{error}</p>}
      <div className="flex gap-3" role="group" aria-label="表示する記録">
        <button type="button" aria-pressed={view === 'create'} className={`rounded px-4 py-2 ${view === 'create' ? 'bg-blue-700 text-white' : 'border bg-white'}`} onClick={() => setView('create')}>作成対象の個人記録（{records.length}件）</button>
        <button type="button" aria-pressed={view === 'saved'} className={`rounded px-4 py-2 ${view === 'saved' ? 'bg-blue-700 text-white' : 'border bg-white'}`} onClick={() => setView('saved')}>作成済みF-SOAIP（{savedRecords.length}件）</button>
      </div>
      <div className="flex flex-wrap items-center gap-4">
        {view === 'create' && <>
        <span className="text-sm">個人記録 {records.length}件 / 選択 {selectedRecords.length}件</span>
        <button disabled={running || loading || !available.length} className="text-blue-700 disabled:opacity-50" onClick={() => setSelected(allSelected ? [] : available.map((record) => record.id))}>{allSelected ? '選択を解除' : '未作成をすべて選択'}</button>
        <button disabled={running || loading || !selectedRecords.length || !modelReady} className="rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50" onClick={generate}>選択した{selectedRecords.length}件を作成</button>
        </>}
        {running && <button className="rounded border px-4 py-2" onClick={requestStop} disabled={stopRequested}>停止</button>}
      </div>
      {view === 'saved' && (
        <section className="space-y-3" aria-label="保存済みのF-SOAIP一覧">
          <p className="text-sm text-gray-600">指定した事業所・児童・期間の保存済みF-SOAIPを表示します。アプリを開き直した場合も「記録を取得・更新」で確認できます。</p>
          {!loading && !savedRecords.length && <p className="text-sm text-gray-500">指定条件の作成済みF-SOAIPはありません。「記録を取得・更新」で保存済みの記録を読み込んでください。</p>}
          {savedRecords.map((record) => (
            <article key={record.id} className="rounded-xl border bg-white p-4">
              <details>
                <summary className="cursor-pointer font-semibold">
                  {record.served_date}
                  <span className="ml-3 text-sm text-blue-700">{record.status === 1 ? '公開' : record.status === 2 ? '下書き' : '公開状態未設定'}</span>
                </summary>
                <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{record.note || '（本文なし）'}</p>
              </details>
            </article>
          ))}
        </section>
      )}
      <p className="text-sm text-gray-600">作成済みのF-SOAIP（削除済みを含む）がある日はスキップします。元の個人記録は変更しません。失敗した記録は再実行できます。</p>
      <p role="status" aria-live="polite" className="text-sm">{summary || (running ? '順番に作成しています。この画面を開いたままお待ちください。' : '')}</p>
      {view === 'create' && <div className="space-y-3">
        {!loading && !records.length && <p className="text-gray-500 text-sm">対象の個人記録を取得すると、ここに一覧が表示されます。</p>}
        {records.map((record) => {
          const result = results[record.id]
          const canSelect = available.some((row) => row.id === record.id)
          return (
            <article key={record.id} className="rounded-xl border bg-white p-4 space-y-2">
              <label className="flex gap-3 items-center font-semibold">
                <input type="checkbox" aria-label={`${record.served_date}の個人記録を選択`} disabled={running || !canSelect} checked={selected.includes(record.id) && canSelect} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, record.id] : previous.filter((id) => id !== record.id))} />
                {record.served_date}
                <span className={`text-sm ${result?.status === 'failed' ? 'text-red-600' : 'text-blue-700'}`}>{result?.text || record.state}</span>
              </label>
              <p className="whitespace-pre-wrap text-sm text-gray-700">{record.note || '（本文なし）'}</p>
              {result?.note && <details><summary className="cursor-pointer text-sm text-blue-700">作成したF-SOAIPを確認</summary><p className="mt-2 whitespace-pre-wrap text-sm">{result.note}</p></details>}
            </article>
          )
        })}
      </div>}
    </div>
  )
}
