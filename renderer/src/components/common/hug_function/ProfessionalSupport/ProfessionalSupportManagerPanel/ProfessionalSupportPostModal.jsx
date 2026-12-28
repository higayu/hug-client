import RecordSubmissionWordsPanel from '../../RecordSubmissionCheck/RecordSubmissionWordsPanel.jsx'
import { useRecordSubmissionWarning, RecordSubmissionRulesRetry } from '../../RecordSubmissionCheck/useRecordSubmissionWarning.jsx'
import { useEffect, useState } from 'react'

import { ModalPortal } from '@/components/modals/ModalPortal.jsx'
import { PlanNotesPanel } from '@/components/common/hug_function/Plan'
import ToggleContainer from '@/components/ui/ToggleContainer'
import { getProfessionalSupportSubmissionFields } from '../../RecordSubmissionCheck/index.js'

export default function ProfessionalSupportPostModal({
  open,
  submitting = false,
  childName = '',
  childId = '',
  professionalPlanNotes = '',
  facilityId = '',
  initialDate = '',
  initialStartTime = '',
  initialEndTime = '',
  initialContents = '',
  errorMessage = '',
  saveMode = 'draft',
  onCancel,
  onSubmit,
}) {
  const [date, setDate] = useState(initialDate)
  const [startTime, setStartTime] = useState(initialStartTime)
  const [endTime, setEndTime] = useState(initialEndTime)
  const [title, setTitle] = useState('記録')
  const [contents, setContents] = useState(initialContents)
  const [updatedPlan, setUpdatedPlan] = useState(null)

  useEffect(() => {
    if (!open) return

    setDate(initialDate || '')
    setStartTime(initialStartTime || '')
    setEndTime(initialEndTime || '')
    setTitle('記録')
    setContents(initialContents || '')
    setUpdatedPlan(null)
  }, [
    open,
    initialDate,
    initialStartTime,
    initialEndTime,
    initialContents,
    childId,
  ])

  useEffect(() => {
    if (!open) return undefined

    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !submitting) {
        event.preventDefault()
        onCancel?.()
      }
    }

    window.addEventListener('keydown', onKeyDown)

    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [open, submitting, onCancel])

  const submissionWarning = useRecordSubmissionWarning(getProfessionalSupportSubmissionFields({ title, contents }), open)

  if (!open) return null

  const saveLabel =
    saveMode === 'created'
      ? '保存'
      : '下書き保存'



  const submitWithMode = () => {
    if (
      submitting ||
      !date ||
      !contents.trim() ||
      Boolean(submissionWarning)
    ) {
      return
    }

    onSubmit?.(
      {
        dateStr: date,
        startTime,
        endTime,
        title,
        contents,
      },
      saveMode,
    )
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    submitWithMode()
  }

  return (
    <ModalPortal>
      <div
        className="fixed inset-0 z-[20000] flex items-center justify-center bg-black/60 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="professional-support-modal-title"
        onMouseDown={(event) => {
          if (
            event.target === event.currentTarget &&
            !submitting
          ) {
            onCancel?.()
          }
        }}
      >
        <form
          onSubmit={handleSubmit}
          className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-gray-700 bg-gray-900 p-4 text-white shadow-2xl"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2
                id="professional-support-modal-title"
                className="text-base font-bold"
              >
                専門的支援 登録
              </h2>

              <p className="mt-0.5 text-xs text-gray-400">
                HUGの編集画面は開かず、入力内容を直接POSTします。
              </p>
            </div>

            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="rounded px-2 py-1 text-gray-300 hover:bg-gray-800 disabled:opacity-50"
              aria-label="閉じる"
            >
              ✕
            </button>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2 rounded bg-gray-800 p-2 text-xs">
            <div>
              <span className="text-gray-400">
                児童
              </span>

              <div className="font-semibold">
                {childName || childId || '-'}
              </div>
            </div>

            <div>
              <span className="text-gray-400">
                施設ID
              </span>

              <div className="font-semibold">
                {facilityId || '-'}
              </div>
            </div>
          </div>

          <div className="mb-3">
            <ToggleContainer
              buttonLabel="専門的支援計画を表示・更新"
              defaultOpen={false}
            >
              <PlanNotesPanel
                type="professional"
                childId={childId}
                facilityId={facilityId}
                notes={updatedPlan ?? professionalPlanNotes}
                onUpdated={setUpdatedPlan}
                emptyText="専門的支援計画はまだ保存されていません"
              />
            </ToggleContainer>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs text-gray-300 sm:col-span-1">
              実施日

              <input
                type="date"
                value={date}
                onChange={(e) =>
                  setDate(e.target.value)
                }
                required
                readOnly
                className="mt-1 w-full cursor-default rounded border border-gray-600 bg-gray-800 px-2 py-2 text-sm text-gray-200"
              />
            </label>

            <label className="text-xs text-gray-300">
              開始時刻

              <input
                type="time"
                value={startTime}
                onChange={(e) =>
                  setStartTime(e.target.value)
                }
                className="mt-1 w-full rounded border border-gray-600 bg-gray-800 px-2 py-2 text-sm text-white"
              />
            </label>

            <label className="text-xs text-gray-300">
              終了時刻

              <input
                type="time"
                value={endTime}
                onChange={(e) =>
                  setEndTime(e.target.value)
                }
                className="mt-1 w-full rounded border border-gray-600 bg-gray-800 px-2 py-2 text-sm text-white"
              />
            </label>
          </div>

          <label className="mt-3 block text-xs text-gray-300">
            項目名

            <input
              type="text"
              value={title}
              onChange={(e) =>
                setTitle(e.target.value)
              }
              className="mt-1 w-full rounded border border-gray-600 bg-gray-800 px-2 py-2 text-sm text-white"
            />
          </label>

          <label className="mt-3 block text-xs text-gray-300">
            記録内容

            <textarea
              value={contents}
              onChange={(e) =>
                setContents(e.target.value)
              }
              required
              rows={9}
              autoFocus
              placeholder="専門的支援の実施内容を入力してください"
              className="mt-1 w-full resize-y rounded border border-gray-600 bg-gray-800 px-3 py-2 text-sm leading-relaxed text-white outline-none focus:border-purple-500"
            />
          </label>

          <RecordSubmissionWordsPanel />
            <RecordSubmissionRulesRetry />
            {submissionWarning && (
            <p role="status" className="mt-3 rounded border border-amber-600 bg-amber-950/60 px-3 py-2 text-xs text-amber-200">
              {submissionWarning}
            </p>
          )}

          {errorMessage ? (
            <div className="mt-3 rounded border border-red-700 bg-red-950/60 px-3 py-2 text-xs text-red-200">
              {errorMessage}
            </div>
          ) : null}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="rounded bg-gray-700 px-4 py-2 text-sm font-semibold hover:bg-gray-600 disabled:opacity-50"
            >
              キャンセル
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                !date ||
                !contents.trim() ||
                Boolean(submissionWarning)
              }
              className="rounded bg-purple-600 px-4 py-2 text-sm font-semibold hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? '送信中...'
                : `${saveLabel}して専門＋を登録`}
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  )
}