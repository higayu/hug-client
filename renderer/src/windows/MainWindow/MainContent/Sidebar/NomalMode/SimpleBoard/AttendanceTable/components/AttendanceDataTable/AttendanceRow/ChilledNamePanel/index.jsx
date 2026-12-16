
import { useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ChildKadai from '@/components/common/ChildKadai'
import {
  ExpandableLabelPanel,
  ExpandableManagerPanel,
} from '@/components/ui/ManagerPanel'

import MultiContents from '@/components/common/hug_function/MultiContents';


export default function ChilledNamePanel({
  selectedChildId,
  selectedChildName,
  currentYmd,
  labelName='',
  className='',
  panelClassName='',
}) {
  const dialogRef = useRef(null)
  const [kadaiOpen, setKadaiOpen] = useState(false)

  return (
    <>
    <ExpandableLabelPanel
      label={labelName}
      expandDirection="up"
      buttonClassName={className}
      panelClassName={panelClassName}
    >
      <MultiContents  
        selectedChildId={selectedChildId}
        selectedChildName={selectedChildName}
        currentYmd={currentYmd}
        onOpenKadai={() => {
          setKadaiOpen(true)
          dialogRef.current?.showModal()
        }}
      />
    </ExpandableLabelPanel>
    {createPortal(
      <dialog
        ref={dialogRef}
        aria-label={`${selectedChildName || '児童'}の課題`}
        onClose={() => setKadaiOpen(false)}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        className="m-auto max-h-[90vh] w-[95vw] max-w-6xl overflow-y-auto rounded-lg bg-white p-0 text-left text-base text-slate-900 shadow-xl backdrop:bg-black/40"
      >
        {kadaiOpen && (
          <>
            <header className="flex items-center justify-between border-b p-4">
              <h2 className="font-bold">{selectedChildName}の課題</h2>
              <button
                type="button"
                autoFocus
                onClick={() => dialogRef.current?.close()}
                className="rounded border px-3 py-1 hover:bg-slate-100"
              >
                閉じる
              </button>
            </header>
            <ChildKadai key={selectedChildId} selectedChildId={selectedChildId} />
          </>
        )}
      </dialog>,
      document.body,
    )}
    </>
  );
}
