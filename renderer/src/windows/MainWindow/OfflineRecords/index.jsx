import { useAppState } from '@/AppStateContext'
import OfflineRecordContent from './OfflineRecordContent'

export default function OfflineRecords() {
  const state = useAppState()
  return <OfflineRecordContent key={`${state.STAFF_ID}:${state.FACILITY_ID}`} {...state} />
}
