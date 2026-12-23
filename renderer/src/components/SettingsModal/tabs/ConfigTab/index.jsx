import PassWordInput from '@/components/ui/PassWordInput'
import {
  useEffect,
  useState,
} from 'react'

import { useAppState } from '@/AppStateContext'
import { useToast } from '@/utils/notifications.jsx'
import { useDataBase } from '@/hooks/useDataBase'  // ← 追加

import {
  loadConfig,
  saveConfig,
} from '@/utils/config/configUtils'

import {
  createConfigFormState,
  normalizeConfigData,
} from './parts'

function ConfigTab() {
  const [isSaving, setIsSaving] = useState(false)

  const {
    appState,
    updateAppState,
  } = useAppState()

  // 🔥 useDataBase フックから reloadData を取得
  const { reloadData } = useDataBase()

  const {
    showSuccessToast,
    showErrorToast,
  } = useToast()

  const [form, setForm] = useState(() => {
    return createConfigFormState(appState)
  })

  /*
   * config.jsonの値がRedux側で変更された場合、
   * フォームへ反映する。
   */
  useEffect(() => {
    setForm(
      createConfigFormState(appState)
    )
  }, [
    appState?.APP_LOCK_ENABLED,
    appState?.APP_LOCK_PASSCODE,
    appState?.HUG_USERNAME,
    appState?.HUG_PASSWORD,
  ])

  const handleInputChange = (event) => {
    const {
      name,
      value,
    } = event.target

    setForm((previous) => {
      return {
        ...previous,
        [name]: value,
      }
    })
  }

  /*
   * config.jsonへ保存
   */
  const handleSave = async () => {
    if (isSaving) {
      return
    }

    setIsSaving(true)

    try {
      const configPatch = normalizeConfigData(form)
      if (configPatch.APP_LOCK_ENABLED && !configPatch.APP_LOCK_PASSCODE) {
        throw new Error('ロックをONにする場合はパスコードを入力してください')
      }

      const currentConfig = await loadConfig()
      if (!currentConfig) {
        throw new Error('現在のconfig.jsonを読み込めませんでした')
      }
      const configData = { ...currentConfig, ...configPatch }
      delete configData.CURRENT_DAY_OF_WEEK

      void 0

      const result = await saveConfig(configData)

      if (
        result === false ||
        result == null ||
        result?.success === false
      ) {
        throw new Error(
          result?.error ||
          result?.message ||
          'config.jsonの保存処理が失敗しました'
        )
      }

      // 保存成功後にReduxへ反映
      updateAppState(configPatch)
      setForm(configPatch)

      // 🔥 データベースを再取得
      let dbSuccess = false
      try {
        void 0
        if (typeof reloadData === 'function') {
          dbSuccess = await reloadData({ reason: 'config-saved' })
          if (dbSuccess) {
            void 0
          } else {
            console.warn('[ConfigTab] データベース再取得失敗')
          }
        } else {
          console.warn('[ConfigTab] reloadData関数が利用できません')
        }
      } catch (reloadError) {
        console.error('[ConfigTab] データ再取得エラー:', reloadError)
      }

      // トーストメッセージを表示
      if (dbSuccess) {
        showSuccessToast('Config.jsonを保存し、データを再取得しました')
      } else {
        // config保存は成功したが、データ再取得に失敗した場合
        showSuccessToast('Config.jsonの保存は成功しましたが、データ再取得に失敗しました')
      }

      void 0
    } catch (error) {
      console.error('[ConfigTab] Config.json保存エラー:', error)
      showErrorToast(
        error?.message || 'Config.jsonの保存に失敗しました'
      )
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div>
      <h3 className="mb-4 border-b border-gray-200 pb-2 text-lg text-gray-700">
        ID・パスワードの設定
      </h3>

      <div className="mb-2 rounded-lg border border-gray-500 bg-slate-50 p-2">
        <p className="font-bold">
          【 ログイン用データ 】
        </p>

        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="config-username"
            className="min-w-[120px] font-medium text-gray-700"
          >
            HUGユーザー名:
          </label>

          <input
            type="text"
            id="config-username"
            name="HUG_USERNAME"
            value={form.HUG_USERNAME}
            onChange={handleInputChange}
            className="max-w-[200px] flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm transition-all focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
          />
        </div>

        <div className="mb-3 flex items-center py-2">
          <label
            htmlFor="config-password"
            className="min-w-[120px] font-medium text-gray-700"
          >
            HUGパスワード:
          </label>

          <PassWordInput containerClassName="w-full max-w-[200px] flex-1"
              id="config-password"
              name="HUG_PASSWORD"
              value={form.HUG_PASSWORD}
              onChange={handleInputChange}
              className="w-full flex-1 rounded-md border border-gray-300 px-3 py-2 pr-10 text-sm transition-all focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
        </div>
      </div>

      <div className="mb-6 rounded-lg border border-gray-300 bg-slate-50 p-4">
        <p className="mb-3 font-bold">起動時のロック</p>
        <label className="mb-3 flex items-center gap-2">
          <input type="checkbox" checked={form.APP_LOCK_ENABLED}
            onChange={(event) => setForm((previous) => ({ ...previous, APP_LOCK_ENABLED: event.target.checked }))} />
          パスコードロックを有効にする
        </label>
        <label htmlFor="config-lock-passcode" className="mr-3">パスコード:</label>
        <PassWordInput id="config-lock-passcode" visibilityLabel="パスコード" name="APP_LOCK_PASSCODE"
          autoComplete="new-password" value={form.APP_LOCK_PASSCODE} onChange={handleInputChange}
          disabled={!form.APP_LOCK_ENABLED}
          className="rounded border border-gray-300 px-3 py-2 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-200 disabled:text-gray-500" />
        <p className="mt-2 text-sm text-gray-600">保存後、次回のアプリ起動から適用されます。</p>
      </div>

      <div className="mb-6 flex gap-2.5">
        <button
          id="save-config"
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="cursor-pointer rounded-md border-none bg-gradient-to-r from-blue-600 to-blue-700 px-5 py-2.5 font-medium text-white transition-all duration-200 hover:-translate-y-0.5 hover:from-blue-700 hover:to-blue-800 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving
            ? '保存中...'
            : 'ID・パスワードの変更を保存'}
        </button>
      </div>
    </div>
  )
}

export default ConfigTab
