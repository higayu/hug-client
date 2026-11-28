import RecordTable from './RecordTable'

const field = 'rounded border border-gray-300 bg-white p-2 text-gray-900'

export default function OfflineRecordModal({ FACILITY_ID, selectedDate, dirty, busy, loading, setSelectedDate, setSelectedChildId, setDeleteConfirm, setRefresh, childSearch, setChildSearch, error, message, selectedChildId, availableChildren, addRecord, records, exportCsv, deleteConfirm, deleteTransferred, pendingOnly, setPendingOnly, tableRows, drafts, children, appState, dbStaffs, setOpen, setError, change, save, discard }) {
  return <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="offline-title" className="flex max-h-full w-full max-w-7xl flex-col overflow-auto rounded-lg bg-white p-5 text-gray-900 shadow-xl">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="offline-title" className="text-lg font-bold">HUG停止中の記録・入退室（Laravel共有）</h2>
          <button type="button" className={field} disabled={loading || !records.length} onClick={exportCsv}>対象日の記録をCSV出力</button>
          <button type="button" className={field} disabled={dirty || busy || loading || !records.some(record => record.transferred)} onClick={() => setDeleteConfirm(true)}>対象日の転記済みを削除</button>
          <button type="button" className={`${field} ml-auto`} disabled={busy} onClick={() => setOpen(false)}>閉じる</button>
        </div>
        <p className="my-3 text-sm">HUGへの接続は不要です。Laravelにログインして利用します。個人記録と専門的支援加算の記録を施設・児童・日付ごとに共有します。復旧後はHUGへ手動転記し、転記済みにチェックして保存してください。</p>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span>施設ID：{FACILITY_ID || '未選択'}</span>
          <label>対象日 <input type="date" required className={field} value={selectedDate} disabled={dirty || busy} onChange={event => {
            if (!event.target.value) return
            setSelectedDate(event.target.value)
            setSelectedChildId('')
            setDeleteConfirm(false)
          }} /></label>
          <button type="button" className={field} disabled={dirty || busy || loading} onClick={() => { setRefresh(value => value + 1); setDeleteConfirm(false) }}>一覧を更新</button>
          <label className="ml-2 inline-flex items-center gap-1"><input type="checkbox" checked={pendingOnly} onChange={e => setPendingOnly(e.target.checked)} /> 未転記のみ表示</label>
        </div>
        <div className="mb-3 grid grid-cols-1 items-start gap-3 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <label className="min-w-0 flex flex-col gap-1" title="児童の選択候補と保存済みの記録を絞り込みます。未保存の行は常に表示します。">児童名で検索
          <input type="search" className={field} value={childSearch} onChange={event => setChildSearch(event.target.value)} placeholder="児童名・ふりがなの一部を入力" />
        </label>
          <div className="flex flex-wrap items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1">追加する児童
                <select className={`${field} w-full`} value={selectedChildId} disabled={busy || loading} onChange={event => setSelectedChildId(event.target.value)}>
                  <option value="">児童を選択してください</option>
                  {availableChildren.map(child => <option key={child.id} value={child.id}>{child.name}</option>)}
                </select>
              </label>
              <button type="button" className={field} disabled={busy || loading || !FACILITY_ID || !availableChildren.some(child => String(child.id) === selectedChildId)} title="児童の行を追加" onClick={addRecord}>追加</button>
          </div>
        </div>
        {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
        {message && <p role="status" className="mb-3 text-green-700">{message}</p>}
        <div className="flex flex-col gap-5">
          <div className="order-1 flex flex-col gap-3">
            {deleteConfirm && <div role="alert" className="rounded border border-red-300 p-3 text-sm">
              <p>{selectedDate} の転記済み記録 {records.filter(record => record.transferred).length}件をLaravelから削除します。全端末に反映され、元に戻せません。</p>
              <button type="button" className="mr-2 rounded bg-red-700 px-3 py-2 text-white" disabled={busy || dirty || loading} onClick={deleteTransferred}>転記済みを削除する</button>
              <button type="button" className={field} onClick={() => setDeleteConfirm(false)}>キャンセル</button>
            </div>}
            {dirty && <p className="text-sm text-amber-800">未保存の行があります。行ごとに保存してください。閉じても入力内容は保持しますが、再起動すると未保存の入力は失われます。</p>}
            <details className="text-sm text-gray-600">
              <summary className="cursor-pointer select-none font-medium">利用方法・注意事項</summary>
              <p className="mt-2 leading-relaxed">同じ施設・日付では、同じ児童は1行だけ追加できます（未保存・転記済みを含む）。児童の行を追加して、時刻・個人記録・専門的支援加算を直接入力してください。時刻や記録を変更すると未転記に戻ります。CSVには保存済みの内容を出力します。復旧後は児童名を開いた中の「個」から個人記録を、専門支援欄から専門的支援を登録できます。各登録画面には行の入力内容を渡します。HUGで保存結果を確認してから転記済みにしてください。</p>
            </details>
            <RecordTable {...{ loading, tableRows, drafts, children, FACILITY_ID, appState, dbStaffs, busy, setOpen, setError, change, save, discard }} />
          </div>
        </div>
      </section>
    </div>
}
