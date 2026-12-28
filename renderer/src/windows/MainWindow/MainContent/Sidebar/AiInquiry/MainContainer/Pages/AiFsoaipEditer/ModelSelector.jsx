import { useSettingsRevision } from '@/hooks/useSettingsRevision'
import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { selectLaravelAuth } from '@/store/slices/authSlice'

export default function ModelSelector({ disabled, value, onChange, onReadyChange }) {
  const modelRevision = useSettingsRevision('models')
  const auth = useSelector(selectLaravelAuth)
  const accountId = auth.user?.staff_id ?? auth.user?.id
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true
    setData(null); setError(''); onReadyChange(false)
    async function load() {
      try {
        const api = window.electronAPI?.laravel_fsoaip_models
        if (!api) throw new Error('モデル選択機能を読み込むため、アプリを再起動してください。')
        const response = await api()
        if (!response?.success) throw new Error(response?.message || 'モデル情報を取得できませんでした。')
        const result = response.data?.data ?? response.data
        if (!result?.success) throw new Error(result?.message || 'モデル情報を取得できませんでした。')
        if (active) { setData(result); onReadyChange(true) }
      } catch (cause) {
        if (active) setError(cause.message)
      }
    }
    load()
    useEffect(() => { onChange('') }, [accountId, onChange])

  return () => { active = false }
  }, [accountId, modelRevision, reload, onChange, onReadyChange])

  useEffect(() => { onChange('') }, [accountId, onChange])

  return (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <label htmlFor="fsoaip-ai-model" className="mb-2 block font-medium">使用するAIモデル</label>
      {data ? <>
        <select id="fsoaip-ai-model" className="w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          <option value="">会社の標準：{data.default_model.display_name}</option>
          {data.models.map((model) => <option key={model.id} value={model.id}>{model.display_name}（{model.provider}）{Number(model.id) === Number(data.default_model.id) ? '・標準' : ''}</option>)}
        </select>
        <p className="mt-2 text-sm text-gray-500">選択したモデルを今回のF-SOAIP作成に使用します。一括作成中は同じモデルを使用します。</p>
      </> : !error && <p role="status" className="text-sm">モデルを取得中…</p>}
      {error && <div role="alert" className="mt-2 text-sm text-red-600">{error} <button type="button" className="underline" disabled={disabled} onClick={() => setReload((previous) => previous + 1)}>再取得</button></div>}
    </div>
  )
}
