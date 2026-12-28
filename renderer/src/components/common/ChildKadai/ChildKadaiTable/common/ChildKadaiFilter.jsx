import { getTodayYmdString } from '@/utils/date/dateYMD'

function ChildKadaiFilter({
  selectedChildName,
  selectedChildId,
  filterRecordTypeId,
  setFilterRecordTypeId,
  recordTypes,
  categories = [],
  categoryId = "",
  onCategoryChange,
  loading,
  mode, date, onDateChange,
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-4">
      <div className="text-sm font-medium">
        <span className="mb-1 block">児童</span>
        <div className="min-w-48 rounded border bg-gray-50 px-3 py-1 text-gray-800">
          {selectedChildName || `児童ID: ${selectedChildId}`}
        </div>
      </div>

      {mode === "date" ? (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-medium">
            対象日付
            <input type="date" value={date} onChange={e => onDateChange(e.target.value)} className="ml-2 rounded border px-3 py-1" />
          </label>
          <button
            type="button"
            onClick={() => onDateChange(getTodayYmdString())}
            className="rounded border border-blue-600 px-3 py-1 text-sm text-blue-700 hover:bg-blue-50"
          >
            今日
          </button>
        </div>
      ) : <>
      <label className="text-sm font-medium">
        <span className="mb-1 block">課題分類</span>
        <select value={categoryId} onChange={e => onCategoryChange?.(e.target.value)} className="w-40 rounded border px-3 py-1">
          <option value="">選択してください</option>
          <option value="all">すべて</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          <option value="uncategorized">未分類</option>
        </select>
      </label>
      <label className="text-sm font-medium">
        <span className="mb-1 block">課題のタイプ</span>
        <select
          disabled={!categoryId}
          value={filterRecordTypeId}
          onChange={(event) => setFilterRecordTypeId(event.target.value)}
          className="w-48 rounded border px-3 py-1"
        >
          <option value="">選択してください</option>
          {recordTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      </label>

      </>}
      {loading && <span className="text-sm">取得中...</span>}
    </div>
  )
}

export default ChildKadaiFilter
