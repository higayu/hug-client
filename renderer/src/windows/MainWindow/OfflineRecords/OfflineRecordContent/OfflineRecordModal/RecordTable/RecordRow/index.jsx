import ChilledNamePanel from './ChilledNamePanel'
import { ProfessionalSupportManagerPanel, addProfessionalSupportListAction } from '@/components/common/hug_function'
import { useProfessionalSupportPanelData } from '@/hooks/useProfessionalSupportPanelData'

const field = 'rounded border border-gray-300 bg-white p-2 text-gray-900'

function OfflineProfessionalSupport({ record, facilityId, appState, busy, onOpened }) {
  const supportPanelData = useProfessionalSupportPanelData(record.childId)
  return <ProfessionalSupportManagerPanel
    {...supportPanelData}
    facilityId={facilityId}
    staffId={record.professional_staff_id}
    currentYmd={record.date}
    selectedChildId={record.childId}
    selectedChildName={record.childName}
    initialStartTime={record.enteredAt}
    initialEndTime={record.leftAt}
    initialContents={record.professionalNote}
    onOpened={onOpened}
    onOpenProfessionalSupportList={() => addProfessionalSupportListAction(
      { ...appState, CURRENT_YMD: record.date, FACILITY_ID: facilityId }, record.childId, record.childName,
    )}
    hasEntered={Boolean(record.enteredAt)}
    hasExited={Boolean(record.leftAt)}
    isUIEnabled
    isStop={false}
    loadingAction={busy ? 'offline-record' : null}
    logTag={`OfflineRecord:${record.id}`}
    className="min-w-[220px]"
  />
}

export default function RecordRow({ record, unsaved, child, FACILITY_ID, appState, dbStaffs, busy, loading, setOpen, setError, change, save, discard }) {
  return <tr key={record.id} className={unsaved ? 'bg-amber-50' : 'odd:bg-white even:bg-slate-50'}>
                        <th scope="row" className="min-w-[160px] border border-slate-300 p-3 text-left">
                          <ChilledNamePanel
                            selectedChildId={record.childId}
                            selectedChildName={record.childName}
                            currentYmd={record.date}
                            initialContents={record.personalNote}
                            facilityId={FACILITY_ID}
                            staffId={record.personal_staff_id}
                            onOpened={() => setOpen(false)}
                            onError={cause => setError(cause.message || String(cause))}
                            disabled={busy || loading}
                            labelName={<div className="flex flex-col leading-tight">
                              {child?.furigana && <span className="mb-1 text-[11px] font-medium text-slate-500">{child.furigana}</span>}
                              <span className="font-semibold">{record.childName}</span>
                            </div>}
                            panelClassName="min-w-[220px] text-center text-2xl"
                            className="block w-full rounded-full border border-green-500 bg-transparent px-1 py-0.5 text-left text-slate-900 hover:bg-sky-50 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-400"
                          />
                          {unsaved && <span className="mt-1 block text-xs text-amber-800">未保存</span>}
                        </th>
                        {['enteredAt', 'leftAt'].map((key, index) => <td key={key} className="border border-slate-300 p-2">
                          <input type="time" className={field} aria-label={`${record.childName}の${index === 0 ? '入室' : '退室'}時刻`} value={record[key]} disabled={busy} onChange={event => change(record, key, event.target.value)} />
                        </td>)}
                        {['personalNote', 'professionalNote'].map((key, index) => <td key={key} className="min-w-[240px] border border-slate-300 p-2">
                          <label className="mb-2 flex flex-col gap-1">
                            {index === 0 ? '個人記録の職員' : '専門的支援加算の職員'}
                            <select className={field} aria-label={`${record.childName}の${index === 0 ? '個人記録' : '専門的支援加算'}の職員`} value={record[index === 0 ? 'personal_staff_id' : 'professional_staff_id'] ?? ''} disabled={busy} onChange={event => change(record, index === 0 ? 'personal_staff_id' : 'professional_staff_id', Number(event.target.value))}>
                              <option value="" disabled>職員を選択してください</option>
                              {dbStaffs.map(staff => <option key={staff.id} value={staff.id}>{staff.name}</option>)}
                            </select>
                          </label>
                          {key === 'professionalNote' && <div className="mb-2">
                            <OfflineProfessionalSupport record={record} facilityId={FACILITY_ID} appState={appState} busy={busy || loading} onOpened={() => setOpen(false)} />
                          </div>}
                          <textarea rows={4} maxLength={100000} className={`${field} w-full`} aria-label={`${record.childName}の${index === 0 ? '個人記録' : '専門的支援加算の記録'}`} value={record[key]} disabled={busy} onChange={event => change(record, key, event.target.value)} />
                        </td>)}
                        <td className="whitespace-nowrap border border-slate-300 p-3 text-center">
                          <label><input type="checkbox" checked={record.transferred} disabled={busy} onChange={event => change(record, 'transferred', event.target.checked)} /> 転記済み</label>
                        </td>
                        <td className="border border-slate-300 p-3">
                          <div className="flex flex-col gap-2">
                            <button type="button" className="whitespace-nowrap rounded bg-blue-700 px-3 py-2 text-white disabled:opacity-50" disabled={!unsaved || busy || loading || !FACILITY_ID} onClick={() => save(record)} aria-label={`${record.childName}の記録を保存`}>保存</button>
                            {unsaved && <button type="button" className={field} disabled={busy} onClick={() => discard(record.id)}>{record.revision ? '変更を破棄' : '追加を取消'}</button>}
                          </div>
                        </td>
                      </tr>
}
