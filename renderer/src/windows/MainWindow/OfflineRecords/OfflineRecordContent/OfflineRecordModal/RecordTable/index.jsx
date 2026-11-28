import RecordRow from './RecordRow'

export default function RecordTable({ loading, tableRows, drafts, children, FACILITY_ID, appState, dbStaffs, busy, setOpen, setError, change, save, discard }) {
  return <div className="max-h-[55vh] overflow-auto rounded border shadow-sm">
              <table className="w-full border-collapse text-sm">
                <thead className="sticky top-0 z-10 bg-gray-100">
                  <tr>{['児童名', '入室', '退室', '個人記録', '専門支援', 'HUG転記', '操作'].map(label =>
                    <th key={label} scope="col" className="whitespace-nowrap border border-slate-300 p-3">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {loading ? <tr><td colSpan={7} className="p-3">保存記録を読み込み中…</td></tr> : !tableRows.length ?
                    <tr><td colSpan={7} className="p-3">該当する児童・記録はありません。</td></tr> : tableRows.map(record => {
                      const unsaved = Boolean(drafts[record.id])
                      const child = children.find(child => String(child.id) === String(record.childId))
                      return <RecordRow key={record.id} {...{ record, unsaved, child, FACILITY_ID, appState, dbStaffs, busy, loading, setOpen, setError, change, save, discard }} />
                    })}
                </tbody>
              </table>
            </div>
}
