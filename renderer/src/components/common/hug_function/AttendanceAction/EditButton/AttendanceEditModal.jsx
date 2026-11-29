import { ModalPortal } from '@/components/modals/ModalPortal.jsx'

const HOURS = Array.from({ length: 24 }, (_, index) => String(index))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index))

function TimeSelect({
  label,
  hour,
  minute,
  onHourChange,
  onMinuteChange,
  disabled,
}) {
  return (
    <div className="hug-attendance-edit-time-row">
      <div className="hug-attendance-edit-time-label">{label}</div>

      <div className="hug-attendance-edit-time-selects">
        <select
          value={hour}
          onChange={(event) => onHourChange(event.target.value)}
          disabled={disabled}
        >
          <option value="">--</option>
          {HOURS.map((value) => (
            <option key={value} value={value}>
              {value.padStart(2, '0')}
            </option>
          ))}
        </select>
        <span>時</span>

        <select
          value={minute}
          onChange={(event) => onMinuteChange(event.target.value)}
          disabled={disabled}
        >
          <option value="">--</option>
          {MINUTES.map((value) => (
            <option key={value} value={value}>
              {value.padStart(2, '0')}
            </option>
          ))}
        </select>
        <span>分</span>
      </div>
    </div>
  )
}

/**
 * 入退室時間編集用のRendererモーダル。
 *
 * データ取得・保存・再取得は親の EditButton が担当し、
 * このコンポーネントは表示と入力だけを担当する。
 */
export default function AttendanceEditModal({
  open,
  name = '',
  editData = null,
  isOpening = false,
  isSaving = false,
  loadError = '',
  startHour = '',
  startMinute = '',
  endHour = '',
  endMinute = '',
  providingType = '',
  onProvidingTypeChange,
  saveError = '',
  showPendingRecords = false,
  pendingRecord = null,
  pendingLoading = false,
  pendingError = '',
  pendingImported = false,
  onImportPendingTimes,
  onReloadPending,
  onStartHourChange,
  onStartMinuteChange,
  onEndHourChange,
  onEndMinuteChange,
  onClose,
  onSave,
}) {
  if (!open) return null

  return (
    <ModalPortal>
      <div
        className="hug-attendance-edit-overlay"
        role="presentation"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            onClose?.()
          }
        }}
      >
        <div
          className="hug-attendance-edit-modal"
          role="dialog"
          aria-modal="true"
          aria-label="入退室情報の編集"
        >
          <div className="hug-attendance-edit-header">
            <div>
              <h2>入退室情報の編集</h2>
              <p>{name || editData?.name || '名前未取得'}</p>
            </div>

            <button
              type="button"
              className="hug-attendance-edit-close"
              onClick={onClose}
              disabled={isSaving}
              aria-label="閉じる"
            >
              ×
            </button>
          </div>

          <div className="hug-attendance-edit-body">
            {isOpening ? (
              <div className="py-8 text-center text-sm text-gray-500">
                編集情報を取得中...
              </div>
            ) : loadError ? (
              <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                編集情報の取得に失敗しました。
                <div className="mt-1 break-all text-xs">{loadError}</div>
              </div>
            ) : (
              <>
                {editData?.date && (
                  <div className="hug-attendance-edit-date">{editData.date}</div>
                )}

                {showPendingRecords && <section className="mb-3 rounded border border-amber-300 bg-amber-50 p-3 text-sm" aria-label="未転記の保存記録">
                  <div className="flex items-center justify-between gap-3">
                    <strong>HUG停止時の未転記記録</strong>
                    <button type="button" onClick={onReloadPending} disabled={isSaving || pendingLoading}>再取得</button>
                  </div>
                  {pendingLoading ? <p role="status">未転記記録を取得中...</p> : pendingError ? (
                    <p role="alert" className="text-red-700">{pendingError}</p>
                  ) : pendingRecord ? <>
                    <p className="my-2">入室：{pendingRecord.enteredAt || '未入力'} ／ 退室：{pendingRecord.leftAt || '未入力'}</p>
                    <button type="button" className="rounded bg-amber-700 px-3 py-1 text-white disabled:opacity-50"
                      disabled={isSaving || (!pendingRecord.enteredAt && !pendingRecord.leftAt)} onClick={onImportPendingTimes}>
                      未転記の時刻を取り込む
                    </button>
                    <p className="mt-2 text-xs">入力済みの時刻を編集欄に取り込みます。未入力の時刻は現在の値を維持します。</p>
                    {pendingImported && <p role="status" className="mt-1">時刻を取り込みました。内容を確認して「保存」を押してください。</p>}
                    {(pendingRecord.personalNote || pendingRecord.professionalNote) && <details className="mt-2">
                      <summary>保存した記録を確認</summary>
                      <div className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words">
                        <p className="mt-2 font-bold">個人記録</p>
                        <p>{pendingRecord.personalNote || '未入力'}</p>
                        <p className="mt-2 font-bold">専門的支援加算の記録</p>
                        <p>{pendingRecord.professionalNote || '未入力'}</p>
                      </div>
                    </details>}
                    <p className="mt-2 text-xs">時刻の保存後も未転記として残ります。記録全体の転記完了後、記録保存画面で転記済みにしてください。</p>
                  </> : <p className="mt-2">この施設・児童・日付の未転記記録はありません。</p>}
                </section>}

                <TimeSelect
                  label="入室時間"
                  hour={startHour}
                  minute={startMinute}
                  onHourChange={onStartHourChange}
                  onMinuteChange={onStartMinuteChange}
                  disabled={isSaving}
                />

                <TimeSelect
                  label="退室時間"
                  hour={endHour}
                  minute={endMinute}
                  onHourChange={onEndHourChange}
                  onMinuteChange={onEndMinuteChange}
                  disabled={isSaving}
                />

                {editData?.providingType && (
                  <fieldset className="hug-attendance-edit-time-row" disabled={isSaving}>
                    <legend className="hug-attendance-edit-time-label">提供形態</legend>
                    <div className="flex flex-wrap gap-4">
                      {[['1', '放課後'], ['2', '学休日']].map(([value, label]) => (
                        <label key={value}
                          className={`inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 ${providingType === value ? 'border-blue-600 bg-blue-50 font-semibold text-blue-700' : 'border-gray-400 bg-white text-gray-700'} ${isSaving ? 'cursor-not-allowed opacity-60' : ''}`}>
                          <input type="radio" name="attendance-edit-providing-type"
                            value={value}
                            checked={providingType === value}
                            className="h-5 w-5 shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                            style={{
                              appearance: 'none',
                              background: providingType === value ? 'radial-gradient(circle, #2563eb 0 48%, #ffffff 52%)' : '#ffffff',
                              border: `2px solid ${providingType === value ? '#2563eb' : '#9ca3af'}`,
                              borderRadius: '50%',
                              colorScheme: 'light',
                            }}
                            onChange={() => onProvidingTypeChange?.(value)} />
                          {label}
                        </label>
                      ))}
                    </div>
                    {providingType === '9' && <p className="text-sm">現在：基本報酬を算定しない（変更しない場合は維持）</p>}
                  </fieldset>
                )}
                {saveError && <div role="alert" className="mt-2 text-sm text-red-600">{saveError}</div>}

              </>
            )}
          </div>

          <div className="hug-attendance-edit-actions">
            <button
              type="button"
              className="hug-attendance-edit-cancel"
              onClick={onClose}
              disabled={isSaving}
            >
              キャンセル
            </button>

            <button
              type="button"
              className="hug-attendance-edit-save"
              onClick={onSave}
              disabled={isSaving || isOpening || !editData || Boolean(loadError)}
            >
              {isSaving ? '保存中...' : isOpening ? '取得中...' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  )
}
