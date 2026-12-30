import { notifySettingsChanged } from '@/hooks/useSettingsRevision'
import { useEffect, useState } from 'react'
import { useToast } from '@/utils/notifications.jsx'

export default function UseModelSetting({ data, onSaved }) {
  const { showSuccessToast, showErrorToast } = useToast()
  const [selected, setSelected] = useState({})
  const [levels, setLevels] = useState({})
  const [savingCode, setSavingCode] = useState('')
  const settings = data?.feature_settings ?? []

  useEffect(() => {
    setLevels(Object.fromEntries(settings.flatMap((setting) => setting.available_models.map((model) => [`${setting.feature_code}:${model.id}`, model.thinking_level_configured ?? '']))))
    setSelected(Object.fromEntries(settings.map((setting) => [setting.feature_code, String(setting.ai_type_id)])))
  }, [data?.feature_settings])

  if (!data?.can_manage_default_model) return null

  async function save(setting) {
    const aiTypeId = Number(selected[setting.feature_code])
    if (savingCode || !aiTypeId) return
    setSavingCode(setting.feature_code)
    try {
      if (!window.electronAPI?.laravel_ai_updateDefaultModel) {
        throw new Error('標準モデルの更新機能を読み込むため、アプリを再起動してください。')
      }
      const response = await window.electronAPI.laravel_ai_updateDefaultModel(setting.feature_code, aiTypeId, levels[`${setting.feature_code}:${aiTypeId}`] || null)
      if (!response?.success) throw new Error(response?.message || response?.error?.message || '標準モデルを更新できませんでした。')
      notifySettingsChanged('models')
      showSuccessToast(`${setting.display_name}の標準AIモデル・推論レベルを更新しました`)
      await onSaved?.()
    } catch (cause) {
      showErrorToast(cause.message)
    } finally {
      setSavingCode('')
    }
  }

  return (
    <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
      <h3 className="mb-2 font-semibold">会社の標準モデル</h3>
      <p className="mb-3 text-sm text-gray-600">この会社でLaravel APIを利用するときの標準モデルとその推論レベルを、AI機能ごとに設定します。推論レベルは各モデルに保存されます。</p>
      <div className="overflow-x-auto rounded-md border border-blue-200 bg-white">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-gray-50"><tr><th className="px-3 py-2">AI機能</th><th className="px-3 py-2">コード</th><th className="px-3 py-2">標準モデル</th><th className="px-3 py-2">推論レベル</th><th className="px-3 py-2"><span className="sr-only">操作</span></th></tr></thead>
          <tbody>
            {settings.map((setting) => {
              const value = selected[setting.feature_code] ?? ''
              const model = setting.available_models.find((item) => String(item.id) === value)
              const levelKey = `${setting.feature_code}:${value}`
              const options = Object.entries(model?.thinking_level_options ?? {})
              const level = levels[levelKey] ?? ''
              const changed = Number(value) !== Number(setting.ai_type_id) || level !== (model?.thinking_level_configured ?? '')
              const saving = savingCode === setting.feature_code
              return <tr key={setting.feature_code} className="border-t border-gray-200">
                <td className="px-3 py-2 font-medium">{setting.display_name}</td>
                <td className="px-3 py-2 font-mono text-xs">{setting.feature_code}</td>
                <td className="px-3 py-2"><select aria-label={`${setting.display_name}の標準モデル`} value={value} onChange={(event) => setSelected((previous) => ({ ...previous, [setting.feature_code]: event.target.value }))} disabled={Boolean(savingCode)} className="w-full min-w-64 rounded-md border border-gray-300 bg-white px-3 py-2 disabled:opacity-50">
                  {setting.available_models.map((model) => <option key={model.id} value={model.id}>{model.display_name}（{model.provider}）</option>)}
                </select></td>
                <td className="px-3 py-2"><select aria-label={`${setting.display_name}の推論レベル`} value={level} onChange={(event) => setLevels((previous) => ({ ...previous, [levelKey]: event.target.value }))} disabled={Boolean(savingCode) || !model || (options.length === 0 && !level)} className="rounded-md border border-gray-300 bg-white px-3 py-2 disabled:opacity-50">
                  <option value="">{options.length ? 'モデル既定値' : '指定対象外（モデル既定値）'}</option>
                  {level && !options.some(([key]) => key === level) && <option value={level}>非対応（{level}）</option>}
                  {options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select></td>
                <td className="px-3 py-2"><button type="button" onClick={() => save(setting)} disabled={Boolean(savingCode) || !value || !changed} className="whitespace-nowrap rounded-md bg-blue-600 px-3 py-2 text-white disabled:opacity-50">{saving ? '保存中…' : '保存'}</button></td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
