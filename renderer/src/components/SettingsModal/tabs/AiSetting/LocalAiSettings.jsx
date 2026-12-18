import { useEffect, useState } from 'react'
import { useAppState } from '@/AppStateContext'
import PassWordInput from '@/components/ui/PassWordInput'
import ToggleContainer from '@/components/ui/ToggleContainer'
import { loadConfig, saveConfig } from '@/utils/config/configUtils'
import { useToast } from '@/utils/notifications.jsx'
import {
  createAiConfigFormState,
  normalizeAiConfigData,
} from '../ConfigTab/parts'

const textFieldClass = 'w-full max-w-md rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200'

function Field({ label, name, value, onChange, password = false }) {
  const id = `ai-local-${name.toLowerCase().replaceAll('_', '-')}`
  return (
    <label htmlFor={id} className="grid gap-1 text-sm sm:grid-cols-[180px_minmax(0,1fr)] sm:items-center">
      <span className="font-medium text-gray-700">{label}</span>
      {password ? (
        <PassWordInput
          containerClassName="w-full max-w-md"
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          className={`${textFieldClass} pr-10`}
        />
      ) : (
        <input id={id} name={name} value={value} onChange={onChange} className={textFieldClass} />
      )}
    </label>
  )
}

export default function LocalAiSettings() {
  const { appState, updateAppState } = useAppState()
  const { showSuccessToast, showErrorToast } = useToast()
  const [form, setForm] = useState(() => createAiConfigFormState(appState))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setForm(createAiConfigFormState(appState))
  }, [
    appState?.OPENAI_MAIL,
    appState?.OPENAI_PASSWORD,
    appState?.GEMINI_API_KEY,
    appState?.GEMINI_MODEL,
    appState?.DEEPSEEK_MAIL,
    appState?.DEEPSEEK_PASSWORD,
    appState?.OPEN_ROUTER_API_KEY,
    appState?.OPEN_ROUTER_MODEL,
    appState?.OLLAMA_URL,
    appState?.OLLAMA_MODEL,
  ])

  const change = (event) => {
    const { name, value } = event.target
    setForm((previous) => ({ ...previous, [name]: value }))
  }

  const save = async () => {
    if (saving) return
    setSaving(true)
    try {
      const currentConfig = await loadConfig()
      if (!currentConfig) throw new Error('現在のconfig.jsonを読み込めませんでした')
      const patch = normalizeAiConfigData(form)
      const nextConfig = { ...currentConfig, ...patch }
      delete nextConfig.CURRENT_DAY_OF_WEEK
      const result = await saveConfig(nextConfig)
      if (result !== true) throw new Error('AI接続設定の保存に失敗しました')
      updateAppState(patch)
      setForm(patch)
      showSuccessToast('AI接続設定を保存しました')
    } catch (error) {
      showErrorToast(error?.message || 'AI接続設定の保存に失敗しました')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="rounded-lg border border-gray-200 bg-white p-4">
      <h3 className="mb-1 font-semibold">端末側のAI接続設定</h3>
      <p className="mb-4 text-sm text-gray-600">Laravel API以外のAIをこの端末から直接利用するための認証情報です。</p>
      <div className="space-y-2">
        <ToggleContainer buttonLabel="OpenAI">
          <div className="space-y-3 p-2">
            <Field label="メールアドレス" name="OPENAI_MAIL" value={form.OPENAI_MAIL} onChange={change} />
            <Field label="パスワード" name="OPENAI_PASSWORD" value={form.OPENAI_PASSWORD} onChange={change} password />
          </div>
        </ToggleContainer>
        <ToggleContainer buttonLabel="Gemini">
          <div className="space-y-3 p-2">
            <Field label="API Key" name="GEMINI_API_KEY" value={form.GEMINI_API_KEY} onChange={change} password />
            <Field label="モデル" name="GEMINI_MODEL" value={form.GEMINI_MODEL} onChange={change} />
          </div>
        </ToggleContainer>
        <ToggleContainer buttonLabel="DeepSeek">
          <div className="space-y-3 p-2">
            <Field label="メールアドレス" name="DEEPSEEK_MAIL" value={form.DEEPSEEK_MAIL} onChange={change} />
            <Field label="パスワード" name="DEEPSEEK_PASSWORD" value={form.DEEPSEEK_PASSWORD} onChange={change} password />
          </div>
        </ToggleContainer>
        <ToggleContainer buttonLabel="OpenRouter">
          <div className="space-y-3 p-2">
            <Field label="API Key" name="OPEN_ROUTER_API_KEY" value={form.OPEN_ROUTER_API_KEY} onChange={change} password />
            <Field label="モデル" name="OPEN_ROUTER_MODEL" value={form.OPEN_ROUTER_MODEL} onChange={change} />
          </div>
        </ToggleContainer>
        <ToggleContainer buttonLabel="Ollama">
          <div className="space-y-3 p-2">
            <Field label="URL" name="OLLAMA_URL" value={form.OLLAMA_URL} onChange={change} />
            <Field label="モデル" name="OLLAMA_MODEL" value={form.OLLAMA_MODEL} onChange={change} />
          </div>
        </ToggleContainer>
      </div>
      <button type="button" onClick={save} disabled={saving} className="mt-4 rounded-md bg-blue-600 px-4 py-2 text-white disabled:opacity-50">
        {saving ? '保存中…' : 'AI接続設定を保存'}
      </button>
    </section>
  )
}
