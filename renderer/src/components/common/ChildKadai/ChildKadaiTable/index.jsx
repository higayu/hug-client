import { useMemo } from 'react'
import { AllCommunityModule, ModuleRegistry, themeQuartz } from 'ag-grid-community'
import { AgGridReact } from 'ag-grid-react'

import { useAppState } from '@/AppStateContext'
import { useSelector } from 'react-redux'
import { selectSpaceChildId } from '@/store/workSpaceSelectors.js'

import ChildKadaiFilter from './common/ChildKadaiFilter'
import TableRow from './TableRow'

ModuleRegistry.registerModules([AllCommunityModule])

const asArray = (value) => Array.isArray(value) ? value : []

const asNumber = (value) => {
  if (value == null || String(value).trim() === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

const bestValueStyle = (value, bestValue) => (
  bestValue !== null && asNumber(value) === bestValue
    ? { color: '#2563eb', fontWeight: 700 }
    : { color: 'inherit', fontWeight: 'normal' }
)

const formatDate = (value) => {
  if (!value) return ''

  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString('ja-JP')
}

function ChildKadaiTable({
  spaceId,
  selectedChildId: childId,
  childRecords,
  recordsLoading,
  recordsError,
  recordTypesLoading = false,
  recordTypesError = '',
  categoryId = "",
  onCategoryChange,
  recordTypeId,
  onRecordTypeChange,
  onLoad,
  onCreate,
  onEdit,
  onDelete,
  onShowGraph,
}) {
  const { FACILITY_ID, databaseState } = useAppState()
  const spaceChildId = useSelector(selectSpaceChildId(spaceId))
  const selectedChildId = childId ?? spaceChildId

  const children = asArray(databaseState?.children)
  const recordTypes = asArray(databaseState?.record_types)

  const categories = asArray(databaseState?.record_type_categories)
  const selectedRecordType = recordTypes.find(
    (type) => String(type.id) === String(recordTypeId),
  )
  const effectiveCategoryId = selectedRecordType?.category_id ?? categoryId
  const selectedCategory = categories.find(
    (category) => String(category.id) === String(effectiveCategoryId),
  )
  const isExamCategory = (selectedCategory?.name ?? selectedRecordType?.category_name) === '検定'

  const facilities = asArray(databaseState?.facilitys)
  const childTypes = asArray(databaseState?.children_type)

  const selectedChild = useMemo(
    () => children.find((child) => Number(child.id) === Number(selectedChildId)),
    [selectedChildId, children],
  )

  const rowData = useMemo(() => {
    const childById = new Map(children.map((row) => [Number(row.id), row]))
    const facilityById = new Map(facilities.map((row) => [Number(row.id), row]))
    const childTypeById = new Map(childTypes.map((row) => [Number(row.id), row]))

    return childRecords
      .filter((record) => !FACILITY_ID || Number(record.facility_id) === Number(FACILITY_ID))
      .map((record) => {
        const child = childById.get(Number(record.children_id))

        return {
          ...record,
          child_type_name: childTypeById.get(Number(child?.children_type_id))?.name ?? '',
          facility_name: facilityById.get(Number(record.facility_id))?.name ?? '',
        }
      })
      .filter((row) => Number(row.children_id) === Number(selectedChildId))
      .filter((row) => Number(row.record_type_id) === Number(recordTypeId))
  }, [
    FACILITY_ID,
    childRecords,
    childTypes,
    children,
    facilities,
    selectedChildId,
    recordTypeId,
    recordTypes,
  ])

  const { maxScore, minMistakes } = useMemo(() => {
    let maxScore = null
    let minMistakes = null
    for (const row of rowData) {
      const score = asNumber(row.score)
      const mistakes = asNumber(row.mistakes)
      if (score !== null && (maxScore === null || score > maxScore)) maxScore = score
      if (mistakes !== null && (minMistakes === null || mistakes < minMistakes)) minMistakes = mistakes
    }
    return { maxScore, minMistakes }
  }, [rowData])

  const columnDefs = useMemo(() => {
    const columns = [
      {
        headerName: '編集',
        width: 90,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }) => (
          <TableRow action="edit" record={data} onEdit={onEdit} />
        ),
      },
      {
        headerName: '',
        width: 64,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }) => (
          <TableRow action="delete" record={data} onDelete={onDelete} />
        ),
      },
      {
        headerName: '日付',
        field: 'date',
        width: 120,
        minWidth: 110,
        maxWidth: 140,
        sort: 'desc',
        valueFormatter: ({ value }) => formatDate(value),
      },
      {
        headerName: '点数',
        field: 'score',
        cellStyle: ({ value }) => bestValueStyle(value, maxScore),
        type: 'numericColumn',
        width: 90,
        minWidth: 80,
        maxWidth: 110,
      },
      {
        headerName: 'ミス数',
        field: 'mistakes',
        cellStyle: ({ value }) => bestValueStyle(value, minMistakes),
        type: 'numericColumn',
        width: 95,
        minWidth: 85,
        maxWidth: 115,
      },
      {
        headerName: '施設名',
        field: 'facility_name',
        width: 160,
        minWidth: 130,
        maxWidth: 220,
      },
      {
        headerName: '児童タイプ',
        field: 'child_type_name',
        width: 140,
        minWidth: 120,
        maxWidth: 180,
      },
      {
        headerName: 'メモ1',
        field: 'memo1',
        flex: 1,
        minWidth: 180,
      },
      {
        headerName: 'メモ2',
        field: 'memo2',
        flex: 1.4,
        minWidth: 220,
      },
    ]

    if (isExamCategory) {
      const memoIndex = columns.findIndex((column) => column.field === 'memo1')
      const [memoColumn] = columns.splice(memoIndex, 1)
      const dateIndex = columns.findIndex((column) => column.field === 'date')
      columns.splice(dateIndex + 1, 0, memoColumn)
    }

    return columns
  }, [onDelete, onEdit, maxScore, minMistakes, isExamCategory])

  const defaultColDef = useMemo(() => ({
    sortable: true,
    resizable: true,
    minWidth: 70,
  }), [])

  return (
    <section className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">児童課題記録一覧</h2>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">{rowData.length}件</span>
          <button
            type="button"
            onClick={() => onShowGraph?.({
              childrenId: selectedChildId,
              recordTypeId,
            })}
            disabled={!recordTypeId}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-400"
          >
            グラフ表示
          </button>
          <button type="button" onClick={onCreate} className="rounded bg-green-600 px-4 py-2 text-sm text-white hover:bg-green-700">
            新規追加
          </button>
        </div>
      </div>

      <ChildKadaiFilter
        selectedChildId={selectedChildId}
        selectedChildName={selectedChild?.name ?? ''}
        filterRecordTypeId={recordTypeId}
        setFilterRecordTypeId={onRecordTypeChange}
        recordTypes={recordTypes.filter(t => Number(t.facility_id) === Number(FACILITY_ID) && (!categoryId || String(t.category_id ?? "uncategorized") === categoryId))}
        categories={asArray(databaseState?.record_type_categories)}
        categoryId={categoryId}
        onCategoryChange={onCategoryChange}
        loading={recordsLoading || recordTypesLoading}
        onLoad={onLoad}
      />

      <div style={{ height: 500 }}>
        <AgGridReact
          rowData={rowData}
          columnDefs={columnDefs}
          maintainColumnOrder={false}
          defaultColDef={defaultColDef}
          pagination
          paginationPageSize={20}
          paginationPageSizeSelector={[20, 50, 100]}
          loading={recordsLoading || recordTypesLoading}
          overlayNoRowsTemplate="表示できる課題記録がありません。"
          theme={themeQuartz}
        />
      </div>
      {recordTypesLoading && (
        <p className="mt-2 text-sm text-gray-600">課題タイプを取得中...</p>
      )}
      {recordTypesError && (
        <p className="mt-2 text-sm text-red-600">{recordTypesError}</p>
      )}
      {recordsError && (
        <p className="mt-2 text-sm text-red-600">{recordsError}</p>
      )}
    </section>
  )
}

export default ChildKadaiTable
