import { useCallback, useEffect, useRef, useState } from 'react'

import { useDispatch, useSelector } from 'react-redux'
import { useAppState } from '@/AppStateContext'
import { setRecordTypes, setRecordTypeCategories } from '@/store/slices/databaseSlice'
import { laravelApi } from '@/hooks/useDataBase/sql/laravelApi'
import { selectSpaceChildId } from '@/store/workSpaceSelectors.js'

import ChildKadaiTable from './ChildKadaiTable'
import TypingLand from './TypingLand'
import CreateKadai from './ChildKadaiTable/TableRow/CreateKadai'
import EditKadai from './ChildKadaiTable/TableRow/EditKadai'
import ScoreChartPage from './ChildKadaiTable/TableRow/graph/ScoreChartPage'
import getChildKadaiGraph from './function/GetChildKadaiGraph'
import deleteChildKadai from './ChildKadaiTable/TableRow/function/DeleteChildKadai'

function ChildKadai({ spaceId, selectedChildId: childId }) {
  const spaceChildId = useSelector(selectSpaceChildId(spaceId))
  const selectedChildId = childId ?? spaceChildId
  const { FACILITY_ID, databaseState } = useAppState()
  const dispatch = useDispatch()
  const [recordTypesLoading, setRecordTypesLoading] = useState(false)
  const [recordTypesError, setRecordTypesError] = useState('')

  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [graphTarget, setGraphTarget] = useState(null)
  const [editTarget, setEditTarget] = useState(null)
  const [creating, setCreating] = useState(false)
  const [categoryId, setCategoryId] = useState('')
  const [recordTypeId, setRecordTypeId] = useState('')

  const [view, setView] = useState("kadai")
  const [mode, setMode] = useState('type')
  const [date, setDate] = useState(() => {
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
    return d.toISOString().slice(0, 10)
  })
  const [revision, setRevision] = useState(0)
  const requestId = useRef(0)
  const types = databaseState?.record_types
  useEffect(() => {
    const id = ++requestId.current
    setRecords([]); setError(''); setLoading(false)
    if (!selectedChildId || !FACILITY_ID || recordTypesLoading || recordTypesError) return
    const facilityTypes = (types ?? []).filter(t => Number(t.facility_id) === Number(FACILITY_ID))
    const ids = mode === 'date' ? (date ? facilityTypes.map(t => t.id) : []) :
      (categoryId && facilityTypes.some(t => String(t.id) === String(recordTypeId) && (categoryId === 'all' || String(t.category_id ?? 'uncategorized') === categoryId)) ? [recordTypeId] : [])
    if (!ids.length) return
    setLoading(true)
    const run = async () => {
      try {
        const rows = []
        for (const recordTypeId of ids) {
          if (requestId.current !== id) return
          rows.push(...await getChildKadaiGraph({ childrenId: selectedChildId, recordTypeId }))
        }
        if (requestId.current === id) setRecords(rows.filter(r => Number(r.facility_id) === Number(FACILITY_ID) && (mode !== 'date' || String(r.date).slice(0, 10) === date)))
      } catch (e) {
        if (requestId.current === id) setError(e?.message || '課題記録の取得に失敗しました。')
      } finally {
        if (requestId.current === id) setLoading(false)
      }
    }
    void run()
    return () => { requestId.current++ }
  }, [selectedChildId, FACILITY_ID, mode, date, categoryId, recordTypeId, types, recordTypesLoading, recordTypesError, revision])

  useEffect(() => {
    setRecords([])
    setCategoryId('')
    setRecordTypeId('')
    setError('')
  }, [selectedChildId])

  // ChildKadaiを開いたとき、および施設ID変更時に課題タイプを個別取得する。
  useEffect(() => {
    let active = true
    const facilityId = Number(FACILITY_ID)

    // 別施設の課題タイプ・選択状態を引き継がない。
    dispatch(setRecordTypes([]))
    setCategoryId('')
    setRecordTypeId('')
    setRecords([])
    setGraphTarget(null)
    setEditTarget(null)
    setCreating(false)
    setRecordTypesError('')

    if (!Number.isInteger(facilityId) || facilityId <= 0) {
      setRecordTypesLoading(false)
      setRecordTypesError('施設IDが設定されていません。')
      return () => { active = false }
    }

    setRecordTypesLoading(true)
    const fetchTypes = async () => {
      try {
        const [types, categories] = await Promise.all([laravelApi.getRecordTypes(facilityId), laravelApi.getRecordTypeCategories()])
        if (!active) return
        dispatch(setRecordTypeCategories(categories))
        dispatch(setRecordTypes(types.filter((type) => Number(type.facility_id) === facilityId)))
      } catch (fetchError) {
        if (!active) return
        console.error('[ChildKadai] record types load failed:', fetchError)
        dispatch(setRecordTypes([]))
        setRecordTypesError(fetchError?.message || '課題タイプの取得に失敗しました。')
      } finally {
        if (active) setRecordTypesLoading(false)
      }
    }
    void fetchTypes()
    return () => { active = false }
  }, [FACILITY_ID, dispatch])

  const showTable = useCallback(() => {
    setGraphTarget(null)
    setEditTarget(null)
    setCreating(false)
  }, [])

  const handleSaved = useCallback(async () => {
    showTable()
    setRevision(v => v + 1)
  }, [showTable])

  const handleDelete = useCallback(async (record) => {
    if (!window.confirm('この課題記録を削除しますか？')) return

    setError('')
    try {
      await deleteChildKadai(record.id)
      setRecords((current) => current.filter((item) => Number(item.id) !== Number(record.id)))
    } catch (deleteError) {
      setError(deleteError?.message || '課題記録の削除に失敗しました。')
    }
  }, [])

  if (!selectedChildId) {
    return (
      <section className="p-4">
        <div className="rounded border border-yellow-300 bg-yellow-50 px-4 py-6 text-center font-medium text-yellow-800">
          児童を選択してください
        </div>
      </section>
    )
  }

  if (editTarget) {
    return <EditKadai record={editTarget} onCancel={showTable} onSaved={handleSaved} />
  }

  if (creating) {
    return (
      <CreateKadai
        initialChildrenId={selectedChildId}
        initialRecordTypeId={mode === "type" ? recordTypeId : ""}
        initialDate={mode === "date" ? date : undefined}
        initialCategoryId={mode === "type" && categoryId !== "all" ? categoryId : ""}
        onCancel={showTable}
        onSaved={handleSaved}
      />
    )
  }

  if (graphTarget) {
    return <ScoreChartPage {...graphTarget} onBack={showTable} />
  }

  return (
    <div>
      <nav aria-label="児童課題の表示切替" className="flex gap-2 border-b px-4 py-2">
        {[["kadai", "課題記録"], ["typing", "タイピングランド"]].map(([value, label]) => (
          <button key={value} type="button" aria-pressed={view === value}
            className={`rounded px-4 py-2 text-sm font-medium ${view === value ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"}`}
            onClick={() => setView(value)}>{label}</button>
        ))}
      </nav>
      {view === "typing" ? (
        <TypingLand key={`${FACILITY_ID}:${selectedChildId}`} facilityId={FACILITY_ID} selectedChildId={selectedChildId} />
      ) : (
        <ChildKadaiTable
          spaceId={spaceId}
          selectedChildId={selectedChildId}
          childRecords={records}
          recordsLoading={loading}
          recordTypesLoading={recordTypesLoading}
          recordTypesError={recordTypesError}
          recordsError={error}
          categoryId={categoryId}
          onCategoryChange={(value) => { setCategoryId(value); setRecordTypeId(''); setRecords([]); setError('') }}
          recordTypeId={recordTypeId}
          onRecordTypeChange={(value) => {
            setRecordTypeId(value)
            setRecords([])
            setError('')
          }}
          mode={mode}
          onModeChange={setMode}
          date={date}
          onDateChange={setDate}
          onCreate={() => setCreating(true)}
          onEdit={setEditTarget}
          onDelete={handleDelete}
          onShowGraph={setGraphTarget}
        />
      )}
    </div>
  )
}

export { ChildKadaiTable }
export default ChildKadai
