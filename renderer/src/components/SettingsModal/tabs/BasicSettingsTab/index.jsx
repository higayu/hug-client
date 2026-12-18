import { useEffect, useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useAppState } from '@/AppStateContext'
import { useToast } from '@/utils/notifications.jsx'
import { useDataBase } from '@/hooks/useDataBase'
import { normalizeMemoAutoSaveInterval, MEMO_AUTO_SAVE_MIN_SECONDS, MEMO_AUTO_SAVE_MAX_SECONDS } from '@/utils/memoAutoSave'
import { selectLaravelAuth } from '@/store/slices/authSlice'

import {
  createFormState,
  isNotDeleted,
  normalizeDatabaseType,
  normalizeNormalModeView,
  toBoolean,
  toId,
} from './parts'

function BasicSettingsTab() {
  const [isSaving, setIsSaving] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [isReloading, setIsReloading] = useState(false)
  const auth = useSelector(selectLaravelAuth)

  const {
    appState,
    databaseState,
    iniState,
    saveIni,
    loadIni,
    setIniState,
    updateAppState,
  } = useAppState()

  const {
    showSuccessToast,
    showErrorToast,
  } = useToast()

  // DB全テーブルを再取得するために使用
  // autoLoad は行わず、保存・初期化完了後に明示的に呼び出す
  const { loadDataBase } = useDataBase()

  const [form, setForm] = useState(() => {
    return createFormState({
      apiSettings: iniState?.apiSettings,
      appState,
      authUser: auth.user,
    })
  })

  /*
   * databaseState のテーブルを安全に配列として取得
   */
  const rawFacilities = useMemo(() => {
    return Array.isArray(databaseState?.facilitys)
      ? databaseState.facilitys
      : []
  }, [databaseState?.facilitys])

  const rawStaffs = useMemo(() => {
    return Array.isArray(databaseState?.staffs)
      ? databaseState.staffs
      : []
  }, [databaseState?.staffs])

  const rawFacilityStaff = useMemo(() => {
    return Array.isArray(databaseState?.facility_staff)
      ? databaseState.facility_staff
      : []
  }, [databaseState?.facility_staff])

  /*
   * 必要なテーブルがすべて読み込まれているか
   */
  const databaseReady =
    Array.isArray(databaseState?.facilitys) &&
    Array.isArray(databaseState?.staffs) &&
    Array.isArray(databaseState?.facility_staff)

  /*
   * APIタブの施設候補はログイン職員が facility_staff に登録された施設のみ。
   * company_id / company_staff の会社権限から施設所属を推測しない。
   */
  const authenticatedStaffId = toId(auth.user?.staff_id)

  const facilityList = useMemo(() => {
    if (!authenticatedStaffId) return []

    const assignedIds = new Set(
      rawFacilityStaff
        .filter((relation) => toId(relation?.staff_id) === authenticatedStaffId)
        .map((relation) => toId(relation?.facility_id))
    )

    return rawFacilities
      .filter((facility) => (
        facility?.id != null &&
        facility?.name &&
        isNotDeleted(facility?.is_delete) &&
        assignedIds.has(toId(facility.id))
      ))
      .map((facility) => ({
        id: toId(facility.id),
        name: String(facility.name),
        url: String(facility.url ?? ''),
      }))
  }, [rawFacilities, rawFacilityStaff, authenticatedStaffId])

  /*
   * スタッフごとの所属施設を生成
   */
  const allStaffList = useMemo(() => {
    const facilityIdsByStaffId = new Map()

    rawFacilityStaff.forEach((relation) => {
      const staffId = toId(relation?.staff_id)
      const facilityId = toId(relation?.facility_id)

      if (!staffId || !facilityId) {
        return
      }

      const currentFacilityIds =
        facilityIdsByStaffId.get(staffId) ?? []

      if (!currentFacilityIds.includes(facilityId)) {
        currentFacilityIds.push(facilityId)
      }

      facilityIdsByStaffId.set(
        staffId,
        currentFacilityIds
      )
    })

    return rawStaffs
      .filter((staff) => {
        return (
          staff?.id != null &&
          toId(staff.id) !== '-1' &&
          staff?.name &&
          isNotDeleted(staff?.is_delete)
        )
      })
      .map((staff) => {
        const staffId = toId(staff.id)

        return {
          id: staffId,
          name: String(staff.name),
          notes: String(staff.notes ?? ''),
          facilityIds:
            facilityIdsByStaffId.get(staffId) ?? [],
        }
      })
  }, [rawStaffs, rawFacilityStaff])

  /*
   * 選択中の施設に所属するスタッフだけ表示
   * 施設未選択の場合は全スタッフを表示
   */
  const filteredStaffList = useMemo(() => {
    const selectedFacilityId = toId(
      form.facilityId
    )

    if (!selectedFacilityId) {
      return allStaffList
    }

    return allStaffList.filter((staff) => {
      return staff.facilityIds.includes(
        selectedFacilityId
      )
    })
  }, [
    allStaffList,
    form.facilityId,
  ])

  /*
   * iniStateまたはappStateが外部で更新された場合、
   * フォームにも反映
   */
  useEffect(() => {
    setForm(
      createFormState({
        apiSettings: iniState?.apiSettings,
        appState,
        authUser: auth.user,
      })
    )
  }, [
    iniState?.apiSettings,
    appState?.BASE_URL,
    appState?.STAFF_ID,
    appState?.FACILITY_ID,
    appState?.DATABASE_TYPE,
    appState?.AUTO_SYNCHRONIZATION,
    appState?.AUTO_SWITCHING,
    auth.user,
  ])

  /*
   * ini.jsonに保存された施設IDが施設一覧に存在しない場合、
   * 施設とスタッフの選択を解除
   */
  useEffect(() => {
    if (
      !databaseReady ||
      !form.facilityId
    ) {
      return
    }

    const facilityExists = facilityList.some(
      (facility) => {
        return facility.id === form.facilityId
      }
    )

    if (facilityExists) {
      return
    }

    console.warn(
      '[BasicSettingsTab] 設定中の施設IDが施設一覧にありません:',
      form.facilityId
    )

    setForm((previous) => {
      return {
        ...previous,
        facilityId: '',
      }
    })
  }, [
    databaseReady,
    facilityList,
    form.facilityId,
  ])

  /*
   * 通常のinput、select、checkbox変更
   */
  const handleInputChange = (event) => {
    const {
      name,
      value,
      type,
      checked,
    } = event.target

    setForm((previous) => {
      return {
        ...previous,
        [name]:
          type === 'checkbox'
            ? checked
            : value,
      }
    })
  }

  /*
   * 施設変更時、現在のスタッフがその施設に所属していなければ解除
   */
  const handleFacilityChange = (event) => {
    const nextFacilityId = toId(
      event.target.value
    )

    if (nextFacilityId && !facilityList.some((facility) => facility.id === nextFacilityId)) {
      showErrorToast('所属していない施設は選択できません')
      return
    }

    setForm((previous) => ({
      ...previous,
      facilityId: nextFacilityId,
    }))
  }

  /*
   * ini.jsonへ保存
   */
  const handleSave = async () => {
    if (isSaving || isResetting || isReloading) {
      return
    }

    if (!databaseReady || !authenticatedStaffId) {
      showErrorToast('認証情報または施設所属データを取得できていません')
      return
    }

    if (!form.facilityId || !facilityList.some((facility) => facility.id === toId(form.facilityId))) {
      showErrorToast('自分が所属する施設を選択してください')
      return
    }

    setIsSaving(true)

    try {
      const {
        staffId: _legacyStaffId,
        ...apiSettingsWithoutStaffId
      } = iniState?.apiSettings ?? {}

      const nextApiSettings = {
        ...apiSettingsWithoutStaffId,

        facilityId: toId(form.facilityId),

        databaseType: normalizeDatabaseType(
          form.databaseType
        ),

        memoAutoSaveEnabled: form.memoAutoSaveEnabled,
        memoAutoSaveIntervalSeconds: normalizeMemoAutoSaveInterval(form.memoAutoSaveIntervalSeconds),

        autoAttendanceFetch: String(
          form.autoAttendanceFetch
        ),

        autoSynchronization: String(
          form.autoSynchronization
        ),

        autoSwitching: String(
          form.autoSwitching
        ),

        professionalSupportSaveMode:
          form.professionalSupportSaveMode,

      }

      const nextIniState = {
        appSettings:
          iniState?.appSettings ?? {},

        userPreferences:
          iniState?.userPreferences ?? {},

        apiSettings:
          nextApiSettings,
      }

      void 0

      const result = await saveIni(
        nextIniState
      )

      if (
        result === false ||
        result == null ||
        result?.success === false
      ) {
        throw new Error(
          result?.error ||
          result?.message ||
          'ini.jsonの保存処理が失敗しました'
        )
      }

      /*
       * ContextのiniStateへ反映
       */
      setIniState(nextIniState)

      /*
       * appStateSliceへ即時反映
       */
      updateAppState({
        FACILITY_ID:
          nextApiSettings.facilityId,

        DATABASE_TYPE:
          nextApiSettings.databaseType,

        AUTO_SYNCHRONIZATION:
          form.autoSynchronization,

        AUTO_SWITCHING:
          form.autoSwitching,

      })

      /*
       * 保存内容を反映した状態でDBデータを再取得
       *
       * updateAppState直後は、このコンポーネントが保持している
       * databaseType がまだ旧値の場合があるため、保存した値を
       * forceDatabaseType で明示的に指定する。
       *
       * AUTO_SWITCHING は初回起動時だけ使うため、ここでは false。
       */
      void 0

      const reloadSuccess = await loadDataBase({
        reason: 'basic-settings-saved',
        forceDatabaseType:
          nextApiSettings.databaseType,
        useAutoSwitching: false,
      })

      if (!reloadSuccess) {
        console.warn(
          '[BasicSettingsTab] 基本設定は保存しましたが、DBデータの再取得に失敗しました'
        )

        showErrorToast(
          '基本設定は保存しましたが、データの再取得に失敗しました'
        )
      } else {
        void 0

        showSuccessToast(
          '基本設定を保存し、データを再読み込みしました'
        )
      }

      void 0
    } catch (error) {
      console.error(
        '[BasicSettingsTab] 基本設定保存エラー:',
        error
      )

      showErrorToast(
        error?.message ||
        '基本設定の保存に失敗しました'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleReset = async () => {
    if (isSaving || isResetting || isReloading) return

    if (!window.confirm('ini.jsonの設定をすべて初期値に戻しますか？')) {
      return
    }

    setIsResetting(true)

    try {
      const result = await window.electronAPI.resetIni()
      if (!result?.success || !result?.data) {
        throw new Error(result?.error || 'ini.jsonの初期化に失敗しました')
      }

      const resetIniState = {
        appSettings: result.data.appSettings ?? {},
        userPreferences: result.data.userPreferences ?? {},
        apiSettings: result.data.apiSettings ?? {},
      }
      const nextForm = createFormState({
        apiSettings: resetIniState.apiSettings,
        appState,
        authUser: auth.user,
      })
      const resetNormalModeView = normalizeNormalModeView(
        resetIniState.apiSettings.normalModeView
      )
      const resetDebugFlg = toBoolean(
        resetIniState.apiSettings.debugFlg,
        false
      )

      setIniState(resetIniState)
      setForm(nextForm)
      updateAppState({
        FACILITY_ID: nextForm.facilityId,
        NORMAL_MODE_VIEW: resetNormalModeView,
        DATABASE_TYPE: nextForm.databaseType,
        USE_AI: resetIniState.apiSettings.useAI ?? 'LaravelApi',
        AUTO_SYNCHRONIZATION: nextForm.autoSynchronization,
        AUTO_SWITCHING: nextForm.autoSwitching,
        DEBUG_FLG: resetDebugFlg,
      })

      const reloadSuccess = await loadDataBase({
        reason: 'basic-settings-reset',
        forceDatabaseType: nextForm.databaseType,
        useAutoSwitching: false,
      })

      if (!reloadSuccess) {
        showErrorToast('ini.jsonは初期化しましたが、データの再取得に失敗しました')
      } else {
        showSuccessToast('ini.jsonを初期値に戻しました')
      }
    } catch (error) {
      console.error('[BasicSettingsTab] ini.json初期化エラー:', error)
      showErrorToast(error?.message || 'ini.jsonの初期化に失敗しました')
    } finally {
      setIsResetting(false)
    }
  }

  const handleReload = async () => {
    if (isSaving || isResetting || isReloading) return
    setIsReloading(true)
    try {
      const loadedIni = await loadIni()
      if (!loadedIni) throw new Error('ini.jsonを読み込めませんでした')
      const nextForm = createFormState({
        apiSettings: loadedIni.apiSettings,
        appState,
        authUser: auth.user,
      })
      setForm(nextForm)
      showSuccessToast('基本設定を再読み込みしました')
    } catch (error) {
      showErrorToast(error?.message || '基本設定の再読み込みに失敗しました')
    } finally {
      setIsReloading(false)
    }
  }

  const isProcessing = isSaving || isResetting || isReloading

  return (
    <div>
      <h3 className="mb-4 border-b border-gray-200 pb-2 text-lg text-gray-700">
        基本設定 (ini.json)
      </h3>

      {!databaseReady && (
        <div className="mb-4 rounded-md border border-yellow-300 bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
          施設・スタッフデータを読み込んでいます。
        </div>
      )}

      {databaseReady &&
        facilityList.length === 0 && (
          <div className="mb-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
            自分に登録された施設がありません。施設所属を確認してください。
          </div>
        )}

      <div className="mb-6">
        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="api-facility-id"
            className="min-w-[120px] font-medium text-gray-700"
          >
            施設:
          </label>

          <select
            id="api-facility-id"
            name="facilityId"
            value={form.facilityId}
            onChange={handleFacilityChange}
            disabled={!databaseReady}
            className="max-w-[300px] flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm transition-all disabled:cursor-not-allowed disabled:bg-gray-100"
          >
            <option value="">
              選択してください
            </option>

            {facilityList.map((facility) => (
              <option
                key={facility.id}
                value={facility.id}
              >
                {facility.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="api-staff-id"
            className="min-w-[120px] font-medium text-gray-700"
          >
            スタッフ:
          </label>

          <div
            id="api-staff-id"
            className="max-w-[300px] flex-1 rounded-md border border-gray-300 bg-gray-100 px-3 py-2 text-sm text-gray-800"
          >
            {form.staffId
              ? `${form.staffName || '名称未取得'} (ID: ${form.staffId})`
              : '認証情報を取得できていません'}
          </div>

        </div>

        <div className="mb-3 flex items-center py-2">
          <span className="min-w-[120px] font-medium text-gray-700">
            利用者自動取得:
          </span>

          <label
            htmlFor="api-auto-attendance-fetch"
            className="flex items-center gap-2 text-sm text-gray-700"
          >
            <input
              id="api-auto-attendance-fetch"
              name="autoAttendanceFetch"
              type="checkbox"
              checked={form.autoAttendanceFetch}
              onChange={handleInputChange}
              className="h-4 w-4"
            />
            <span>有効にする</span>
          </label>
        </div>

        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="api-professional-support-save-mode"
            className="min-w-[120px] font-medium text-gray-700"
          >
            専門的支援登録:
          </label>

          <select
            id="api-professional-support-save-mode"
            name="professionalSupportSaveMode"
            value={form.professionalSupportSaveMode}
            onChange={handleInputChange}
            className="max-w-[300px] flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm transition-all"
          >
            <option value="draft">下書き保存</option>
            <option value="created">保存</option>
          </select>
        </div>

        <div className="mb-3 flex items-center gap-2 py-2">
          <span className="min-w-[120px] font-medium text-gray-700">メモ自動保存:</span>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input
              name="memoAutoSaveEnabled"
              type="checkbox"
              checked={form.memoAutoSaveEnabled}
              onChange={handleInputChange}
              disabled={isProcessing}
              className="h-4 w-4"
            />
            有効にする（保存成功時の通知なし）
          </label>
        </div>
        <div className="mb-3 flex flex-wrap items-center gap-2 py-2">
          <label htmlFor="api-memo-auto-save-interval" className="min-w-[120px] font-medium text-gray-700">自動保存の待ち時間:</label>
          <input
            id="api-memo-auto-save-interval"
            name="memoAutoSaveIntervalSeconds"
            type="number"
            min={MEMO_AUTO_SAVE_MIN_SECONDS}
            max={MEMO_AUTO_SAVE_MAX_SECONDS}
            step="1"
            value={form.memoAutoSaveIntervalSeconds}
            onChange={handleInputChange}
            onBlur={() => setForm(previous => ({ ...previous, memoAutoSaveIntervalSeconds: normalizeMemoAutoSaveInterval(previous.memoAutoSaveIntervalSeconds) }))}
            disabled={isProcessing || !form.memoAutoSaveEnabled}
            className="w-24 rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100"
          />
          <span className="text-xs text-gray-500">秒（1〜300秒、初期値3秒）。最後の編集から数えます。</span>
        </div>

      </div>

      <div className="mb-6 flex gap-2.5">
        <button
          id="reload-basic-settings"
          type="button"
          onClick={handleReload}
          disabled={isProcessing}
          className="rounded-md bg-gray-600 px-5 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isReloading ? '再読み込み中...' : '基本設定を再読み込み'}
        </button>
        <button
          id="reset-basic-settings"
          type="button"
          onClick={handleReset}
          disabled={isProcessing}
          className="rounded-md bg-red-600 px-5 py-2.5 text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isResetting
            ? '初期化中...'
            : 'ini.jsonを初期値に戻す'}
        </button>

        <button
          id="save-basic-settings"
          type="button"
          onClick={handleSave}
          disabled={isProcessing}
          className="rounded-md bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving
            ? '保存中...'
            : '基本設定を保存'}
        </button>
      </div>
    </div>
  )
}

export default BasicSettingsTab
