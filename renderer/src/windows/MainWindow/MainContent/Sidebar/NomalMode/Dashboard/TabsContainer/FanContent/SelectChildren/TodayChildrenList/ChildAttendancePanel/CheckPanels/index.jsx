import { useProfessionalSupportPanelData } from '@/hooks/useProfessionalSupportPanelData'
import { useTabs } from '@/hooks/useTabs'
import MultiContents from '@/components/common/hug_function/MultiContents'
import {
  PersonalRecordMgPanel,
  ProfessionalSupportManagerPanel,
} from '@/components/common/hug_function'

export default function CheckPanels({
  spaceId,
  selectedChildId,
  selectedChildName,
  facilityId,
  currentYmd,
  enterTime,
  leaveTime,
  isAbsent,
  hasEntered,
  hasExited,
  isUIEnabled,
  isStop,
  loadingAction,
}) {
  const { addProfessionalSupportListTab } = useTabs(spaceId)
  const supportPanelData = useProfessionalSupportPanelData(selectedChildId)

  return (
    <div className="mt-2 flex w-full flex-col gap-2">
      <div className="flex w-full items-center gap-1">
      <PersonalRecordMgPanel
        selectedChildId={selectedChildId}
        selectedChildName={selectedChildName}
        className="min-w-0 flex-1"
        expandDirection="up"
      />

      <ProfessionalSupportManagerPanel
        {...supportPanelData}
        facilityId={facilityId}
        currentYmd={currentYmd}
        selectedChildId={selectedChildId}
        selectedChildName={selectedChildName}
        enterTime={enterTime}
        leaveTime={leaveTime}
        onOpenProfessionalSupportList={addProfessionalSupportListTab}
        isAbsent={isAbsent}
        hasEntered={hasEntered}
        hasExited={hasExited}
        isUIEnabled={isUIEnabled}
        isStop={isStop}
        loadingAction={loadingAction}
        className="min-w-0 flex-1"
        expandDirection="up"
      />
      </div>

      <MultiContents
        showPersonalRecord={false}
        showKadai={false}
        currentYmd={currentYmd}
        selectedChildId={selectedChildId}
        selectedChildName={selectedChildName}
        disabled={!selectedChildId}
      />
    </div>
  )
}
