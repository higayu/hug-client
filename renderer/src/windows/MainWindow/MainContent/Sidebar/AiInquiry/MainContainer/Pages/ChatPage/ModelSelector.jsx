import { useSettingsRevision } from '@/hooks/useSettingsRevision'
import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { selectLaravelAuth } from '@/store/slices/authSlice';

const unwrap = (response) => {
  if (!response?.success) throw new Error(response?.message || response?.error?.message || 'モデル情報を取得できませんでした。');
  return response.data?.data ?? response.data;
};

export default function ModelSelector({ disabled, onBusyChange }) {
  const modelRevision = useSettingsRevision('models')
  const auth = useSelector(selectLaravelAuth);
  const accountId = auth.user?.staff_id ?? auth.user?.id;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    async function load() {
      try {
        if (!window.electronAPI?.laravel_ai_chat_models) throw new Error('モデル選択機能を読み込むため、アプリを再起動してください。');
        const [settings, models] = await Promise.all([
          window.electronAPI.laravel_ai_settings().then(unwrap),
          window.electronAPI.laravel_ai_chat_models().then(unwrap),
        ]);
        const feature = settings.feature_settings?.find((item) => item.feature_code === 'chatbot');
        const defaultId = feature?.ai_type_id ?? settings.ai_type_id;
        const defaultModel = (feature?.available_models ?? settings.available_models ?? []).find((item) => Number(item.id) === Number(defaultId));
        if (active) setData({ models: models.models ?? [], selected: String(models.selected.ai_type_id), defaultId, defaultModel });
      } catch (cause) {
        if (active) setError(cause.message);
      }
    }
    load();
    return () => { active = false; };
  }, [accountId, modelRevision, reload]);

  async function changeModel(value) {
    if (saving || disabled || !data) return;
    setSaving(true);
    onBusyChange(true);
    setError('');
    try {
      const result = unwrap(await window.electronAPI.laravel_ai_chat_selectModel(Number(value)));
      setData((previous) => ({ ...previous, selected: String(result.selected.ai_type_id) }));
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  }

  return (
    <div className="mb-4 rounded-lg border border-gray-200 p-3 dark:border-gray-700" aria-busy={saving}>
      <label htmlFor="chat-ai-model" className="mb-2 block font-medium">使用するAIモデル</label>
      {data ? <>
        <select id="chat-ai-model" className="input-field w-full" value={data.selected} disabled={disabled || saving || data.models.length === 0} onChange={(event) => changeModel(event.target.value)}>
          {!data.models.some((model) => String(model.id) === data.selected) && <option value={data.selected}>{data.defaultModel?.display_name ?? '現在のモデル'}</option>}
          {data.models.map((model) => <option key={model.id} value={model.id}>{model.display_name}（{model.provider}）{Number(model.id) === Number(data.defaultId) ? '・標準' : ''}</option>)}
        </select>
        <p className="mt-2 text-sm text-gray-500">会社の標準：{data.defaultModel?.display_name ?? '未設定'}。変更は自分のチャットに適用され、次回も使用されます。</p>
      </> : !error && <p role="status">モデルを取得中…</p>}
      {saving && <p role="status" className="mt-2 text-sm">モデルを変更中…</p>}
      {error && <div role="alert" className="mt-2 text-sm text-red-600">{error} {!data && <button type="button" className="underline" disabled={disabled} onClick={() => setReload((value) => value + 1)}>再取得</button>}</div>}
    </div>
  );
}
