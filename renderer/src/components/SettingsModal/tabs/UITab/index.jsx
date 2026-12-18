import {
  useEffect,
  useState,
} from 'react'

import { useAppState } from '@/AppStateContext'
import { useToast } from '@/utils/notifications.jsx'

const createFormState = (iniState) => {
  const ui =
    iniState?.appSettings?.ui ?? {}

  return {
    normalModeView:
      iniState?.apiSettings?.normalModeView === 'simpleBoard'
        ? 'simpleBoard'
        : 'dashboard',

    confirmOnClose:
      ui.confirmOnClose !== false,

    debugFlg: [true, 'true', 1, '1'].includes(
      iniState?.apiSettings?.debugFlg
    ),
  }
}

function UITab() {
  const [isSaving, setIsSaving] = useState(false)
  const [isReloading, setIsReloading] = useState(false)
  const [isUpdatingDebug, setIsUpdatingDebug] = useState(false)

  const {
    iniState,
    loadIni,
    saveIni,
    setIniState,
    updateAppState,
  } = useAppState()

  const {
    showSuccessToast,
    showErrorToast,
  } = useToast()

  const [form, setForm] = useState(() => {
    return createFormState(iniState)
  })

  useEffect(() => {
    setForm(createFormState(iniState))
  }, [
    iniState?.appSettings?.ui,
    iniState?.apiSettings?.normalModeView,
    iniState?.apiSettings?.debugFlg,
  ])

  const handleChange = (event) => {
    const {
      name,
      type,
      checked,
      value,
    } = event.target

    setForm((previous) => ({
      ...previous,

      [name]:
        type === 'checkbox'
          ? checked
          : value,
    }))
  }

  const handleSave = async () => {
    if (isSaving || isReloading) {
      return
    }

    setIsSaving(true)

    try {
      const currentAppSettings =
        iniState?.appSettings ?? {}

      const currentUi =
        currentAppSettings.ui ?? {}

      const nextUi = {
        ...currentUi,

        theme: 'light',

        confirmOnClose:
          form.confirmOnClose,
      }

      // Remove the obsolete setting when saving an existing ini.json.
      delete nextUi.autoRefresh
      delete nextUi.language

      const nextAppSettings = {
        ...currentAppSettings,
        ui: nextUi,
      }

      delete nextAppSettings.window

      const nextIniState = {
        ...iniState,

        appSettings: nextAppSettings,

        userPreferences:
          iniState?.userPreferences ?? {},

        apiSettings: {
          ...(iniState?.apiSettings ?? {}),
          normalModeView: form.normalModeView,
        },
      }

      const result =
        await saveIni(nextIniState)

      if (
        result === false ||
        result == null ||
        result?.success === false
      ) {
        throw new Error(
          result?.error ||
          result?.message ||
          'UI設定の保存に失敗しました'
        )
      }

      setIniState(nextIniState)
      updateAppState({
        NORMAL_MODE_VIEW: form.normalModeView,
      })

      setForm(
        createFormState(nextIniState)
      )

      document.dispatchEvent(
        new CustomEvent(
          'app-settings-updated',
          {
            detail: {
              IniState: nextIniState,
              appSettings:
                nextIniState.appSettings,
            },
          }
        )
      )

      showSuccessToast(
        'UI設定を保存しました'
      )
    } catch (error) {
      console.error(
        '[UITab] 保存エラー:',
        error
      )

      showErrorToast(
        error?.message ||
        'UI設定の保存に失敗しました'
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDebugFlgChange = async (newValue) => {
    if (isUpdatingDebug) return

    setIsUpdatingDebug(true)
    setForm((previous) => ({ ...previous, debugFlg: newValue }))

    try {
      const result = await window.electronAPI.updateIniSetting(
        'apiSettings.debugFlg',
        String(newValue)
      )

      if (!result?.success) {
        throw new Error(
          result?.error || 'デバッグフラグの更新に失敗しました'
        )
      }

      setIniState((previous) => ({
        ...previous,
        apiSettings: {
          ...previous?.apiSettings,
          debugFlg: String(newValue),
        },
      }))
      updateAppState({ DEBUG_FLG: newValue })
      showSuccessToast(
        `デバッグモードを${newValue ? '有効' : '無効'}にしました`
      )
    } catch (error) {
      setForm((previous) => ({ ...previous, debugFlg: !newValue }))
      showErrorToast(
        error?.message || 'デバッグフラグの更新に失敗しました'
      )
    } finally {
      setIsUpdatingDebug(false)
    }
  }

  const handleReload = async () => {
    if (isSaving || isReloading) {
      return
    }

    setIsReloading(true)

    try {
      const loadedIni =
        await loadIni()

      if (!loadedIni) {
        throw new Error(
          'ini.jsonを読み込めませんでした'
        )
      }

      setForm(
        createFormState(loadedIni)
      )
      updateAppState({
        NORMAL_MODE_VIEW:
          loadedIni.apiSettings?.normalModeView === 'simpleBoard'
            ? 'simpleBoard'
            : 'dashboard',
        DEBUG_FLG: [true, 'true', 1, '1'].includes(
          loadedIni.apiSettings?.debugFlg
        ),
      })

      showSuccessToast(
        'UI設定を再読み込みしました'
      )
    } catch (error) {
      console.error(
        '[UITab] 再読み込みエラー:',
        error
      )

      showErrorToast(
        error?.message ||
        'UI設定の再読み込みに失敗しました'
      )
    } finally {
      setIsReloading(false)
    }
  }

  const isProcessing =
    isSaving || isReloading || isUpdatingDebug

  return (
    <div>
      <h3 className="mb-4 border-b border-gray-200 pb-2 text-lg text-gray-700">
        UI設定
      </h3>

      <div className="mb-6">
        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="ui-normal-mode-view"
            className="min-w-[120px] font-medium text-gray-700"
          >
            通常モード表示:
          </label>

          <select
            id="ui-normal-mode-view"
            name="normalModeView"
            value={form.normalModeView}
            onChange={handleChange}
            disabled={isProcessing}
            className="max-w-[300px] flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm transition-all disabled:cursor-not-allowed disabled:bg-gray-100"
          >
            <option value="simpleBoard">簡易版</option>
            <option value="dashboard">通常版（ダッシュボード）</option>
          </select>
        </div>

        <label className="mb-3 flex cursor-pointer items-center gap-2 py-2 font-medium text-gray-700">
          <input
            type="checkbox"
            id="confirm-on-close"
            name="confirmOnClose"
            checked={form.confirmOnClose}
            onChange={handleChange}
            className="h-[18px] w-[18px] accent-blue-600"
          />

          <span>
            ウィンドウを閉じる時、確認ダイアログを表示
          </span>
        </label>
      </div>

      <section className="mb-6 border-t border-gray-200 pt-4">
        <h4 className="mb-3 font-semibold text-gray-800">
          開発者向け設定
        </h4>

        <div className="flex flex-wrap items-center gap-4 py-2">
          <span className="min-w-[120px] font-medium text-gray-700">
            🐞 デバッグモード:
          </span>

          <button
            type="button"
            onClick={() => handleDebugFlgChange(!form.debugFlg)}
            disabled={isProcessing}
            className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${form.debugFlg ? 'bg-blue-600' : 'bg-gray-200'}`}
            role="switch"
            aria-checked={form.debugFlg}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${form.debugFlg ? 'translate-x-5' : 'translate-x-0'}`}
            />
          </button>

          <span className={`text-sm font-medium ${form.debugFlg ? 'text-green-600' : 'text-gray-500'}`}>
            {isUpdatingDebug
              ? '更新中...'
              : form.debugFlg ? '🟢 有効' : '⚪ 無効'}
          </span>

          <span className="text-xs text-gray-500">
            有効にすると開発者向け機能が表示されます
          </span>
        </div>

        {form.debugFlg && (
          <div className="mt-2 rounded-md border border-yellow-200 bg-yellow-50 p-3 sm:ml-[120px]">
            <p className="text-sm font-medium text-yellow-800">
              ⚠️ デバッグモードが有効です
            </p>
            <ul className="mt-1 list-inside list-disc space-y-0.5 text-xs text-yellow-700">
              <li>開発者ツール（DevTools）が利用可能になります</li>
              <li>詳細なデバッグログがコンソールに出力されます</li>
              <li>アプリケーションの動作確認用の追加機能が表示されます</li>
            </ul>
          </div>
        )}
      </section>

      <div className="mb-6 flex gap-2.5">
        <button
          type="button"
          onClick={handleReload}
          disabled={isProcessing}
          className="rounded-md bg-gray-600 px-5 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isReloading
            ? '再読み込み中...'
            : 'UI設定を再読み込み'}
        </button>

        <button
          type="button"
          onClick={handleSave}
          disabled={isProcessing}
          className="rounded-md bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-2.5 text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving
            ? '保存中...'
            : 'UI設定を保存'}
        </button>
      </div>
    </div>
  )
}

export default UITab
