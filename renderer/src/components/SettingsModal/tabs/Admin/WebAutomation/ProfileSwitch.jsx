import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { store } from '@/store/store'
import { selectCanSwitchProfile, selectTestProfile, setTestProfile, setProfileSwitching } from '@/store/slices/authSlice'

export default function ProfileSwitch() {
  const allowed = useSelector(selectCanSwitchProfile)
  const active = useSelector(selectTestProfile)
  const busy = useSelector(s => s.auth.profileBusy || s.auth.profileSwitching)
  const [profiles, setProfiles] = useState([])
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const [selection, setSelection] = useState('')
  useEffect(() => {
    if (!allowed) return
    let live = true
    window.electronAPI.webAutomationV2_permissionProfiles().then(result => {
      if (!live) return
      if (!result?.success || !result.data?.can_switch_automation_profile) throw new Error(result?.message || '取得できません')
      setProfiles(result.data.profiles || []); setReady(true)
    }).catch(e => { if (live) setError(e.message) })
    return () => { live = false }
  }, [allowed])
  if (!allowed) return null
  async function apply(id) {
    const before = store.getState()
    if (!selectCanSwitchProfile(before) || before.auth.profileBusy || before.auth.profileSwitching) return
    store.dispatch(setProfileSwitching(true)); setError('')
    try {
      const result = await window.electronAPI.webAutomationV2_permissionProfiles(id ? { testProfileId: Number(id) } : {})
      if (!result?.success || !result.data?.can_switch_automation_profile || Boolean(result.data.test_mode) !== Boolean(id) || (id && Number(result.data.effective_profile?.id) !== Number(id))) throw new Error(result?.message || '切り替えに失敗しました')
      const now = store.getState()
      if (!selectCanSwitchProfile(now) || now.auth.user.staff_id !== before.auth.user.staff_id || !now.auth.profileSwitching) return
      store.dispatch(setTestProfile(id ? result.data : null))
    } catch (e) { setError(e.message) }
    finally { store.dispatch(setProfileSwitching(false)) }
  }
  return <section className="rounded border p-3 space-y-2">
    <h3 className="font-bold">権限プロファイル切り替え（管理者専用）</h3>
    <p>{active ? `テスト中：${active.effective_profile?.name}` : '通常モード'}</p>
    <select className="border rounded p-2" value={selection} disabled={busy || !ready} onChange={e => setSelection(e.target.value)}>
      <option value="">選択してください</option>
      {profiles.map(p => <option key={p.id} value={p.id}>{p.display_code} {p.name}</option>)}
    </select>
    <button className="border rounded p-2" disabled={busy || !selection || !ready} onClick={() => apply(selection)}>テスト開始</button>
    <button className="border rounded p-2" disabled={busy || !active} onClick={() => apply('')}>通常に戻す</button>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    <p className="text-xs">会社情報は変更されません。公開版Flowのみ対象です。</p>
  </section>
}
