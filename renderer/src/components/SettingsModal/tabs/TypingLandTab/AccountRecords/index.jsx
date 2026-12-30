import { useEffect, useRef, useState } from 'react'
import { RefreshCw, Keyboard, AlertCircle, Crown, Lock } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { groupStages, loadStagePages, stageName } from './stageProgress.mjs'
import CopyButton from '@/components/ui/CopyButton'

const display = (value) => value === null || value === undefined || value === '' ? '—' : String(value)
const numeric = (value) => {
  if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}
const count = (value) => numeric(value) === null ? display(value) : numeric(value).toLocaleString('ja-JP')

function savedAt(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return display(value)
  return new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d)
}

const button = 'inline-flex items-center justify-center gap-1 rounded border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40'

function Stat({ label, value, unit }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-3">
      <div className="text-xs text-slate-600">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
        {count(value)}{numeric(value) !== null && unit ? <span className="ml-1 text-xs font-normal text-slate-500">{unit}</span> : null}
      </div>
    </div>
  )
}

const learningColumns = [
  ['record_no', '記録番号'], ['date_raw', '記録日（保存値）'], ['correct_count', '正解数'],
  ['wrong_count', '誤入力数'], ['play_count', 'プレイ回数'], ['cpm', 'CPM'],
]

function RecordTable({ rows }) {
  const columns = learningColumns
  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-slate-100 text-slate-700">
          <tr>
            {columns.map(([field, label], index) => (
              <th key={field} scope="col" className={`whitespace-nowrap px-3 py-2 font-medium ${index > 1 ? 'text-right' : ''}`}>{label}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {rows.map((row) => (
            <tr key={row.record_no} className="hover:bg-slate-50">
              {columns.map(([field], index) => (
                <td key={field} className={`whitespace-nowrap px-3 py-2 tabular-nums ${index > 1 ? 'text-right' : ''}`}>
                  {field === 'date_raw' ? display(row[field]) : count(row[field])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="px-4 py-8 text-center text-sm text-slate-500">表示できる記録がありません。</p>}
    </div>
  )
}

function StageProgress({ rows }) {
  if (!rows.length) return <p className="rounded border p-6 text-center text-sm text-slate-500">ステージ記録がありません。</p>
  const { worlds, unexpected } = groupStages(rows)
  const cleared = worlds.reduce((sum, world) => sum + world.cleared, 0)
  const crowns = worlds.reduce((sum, world) => sum + world.crowns, 0)
  const unknown = worlds.reduce((sum, world) => sum + world.unknown, 0)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="クリア済みステージ" value={cleared} unit=" / 90" />
        <Stat label="クラウン取得" value={crowns} unit="個" />
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="text-emerald-800">★ クリア</span>
        <span className="text-blue-800">プレイ可能</span>
        <span>未開放・ロック中</span>
        <span className="inline-flex items-center gap-1"><Crown size={15} className="text-amber-600" /> クラウン</span>
        {unknown > 0 && <span role="status" className="text-amber-800">不明・記録なし {unknown}件</span>}
      </div>
      {worlds.map(world => (
        <section key={world.id} className="rounded-lg border border-slate-200 bg-white p-3" aria-label={world.name}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">{world.name}</h3>
            <div className="flex items-center gap-3 text-xs tabular-nums text-slate-700">
              <span>クリア <strong className="text-emerald-800">{world.cleared}/9</strong></span>
              <span className="inline-flex items-center gap-1"><Crown size={15} className="text-amber-600" />{world.crowns}/9</span>
              {world.unknown > 0 && <span>不明 {world.unknown}</span>}
            </div>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar"
            aria-label={world.name + 'のクリア数'} aria-valuemin={0} aria-valuemax={9} aria-valuenow={world.cleared}>
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${world.cleared / 9 * 100}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 lg:grid-cols-9">
            {world.stages.map(stage => {
              const done = stage.status > 0
              const label = stage.status === null ? '不明' : stageName(stage.status)
              const style = done ? 'border-emerald-200 bg-emerald-50' : stage.status === 0
                ? 'border-blue-300 bg-blue-50' : 'border-slate-200 bg-slate-50'
              return (
                <div key={stage.id} className={`flex min-h-[100px] min-w-0 flex-col items-center gap-1 rounded-md border p-2 text-center ${style}`}
                  title={`内部ID ${stage.id}：${label}${stage.crown ? '・クラウン取得' : ''}`}
                  aria-label={`${world.name} ステージ${stage.number}、${label}${stage.crown ? '、クラウン取得' : ''}`}>
                  <div className="flex w-full items-center justify-center">
                    <span className="text-lg font-semibold tabular-nums text-slate-900">{stage.number}</span>
                  </div>
                  {done ? (
                    <div className="whitespace-nowrap text-sm tracking-tight" aria-hidden="true">
                      <span className="text-amber-700">{'★'.repeat(stage.status)}</span>
                      <span className="text-slate-400">{'☆'.repeat(3 - stage.status)}</span>
                    </div>
                  ) : (
                    <>
                      {(stage.status === -2 || stage.status === -1) && <Lock size={14} className="text-slate-500" aria-hidden="true" />}
                      <span className={`text-xs ${stage.status === 0 ? 'font-medium text-blue-800' : 'text-slate-600'}`}>{label}</span>
                    </>
                  )}
                  {stage.crown && <Crown size={17} aria-label="クラウン取得済み" className="fill-amber-300 text-amber-700" />}
                </div>
              )
            })}
          </div>
        </section>
      ))}
      {unexpected.length > 0 && (
        <details className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <summary>分類外のステージ記録（{unexpected.length}件）</summary>
          <ul className="mt-2 list-inside list-disc">
            {unexpected.map(row => <li key={row.stage_index}>ID {row.stage_index}：{stageName(row.stage_status)}（保存値 {display(row.stage_status)}、クラウン {display(row.crown)}）</li>)}
          </ul>
        </details>
      )}
    </div>
  )
}

function CpmChart({ rows }) {
  const chartData = [...rows].reverse().map((row) => ({ record: row.record_no, cpm: numeric(row.cpm) }))
  if (chartData.filter(row => row.cpm !== null).length < 2) return null
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3">
      <h3 className="mb-2 text-sm font-medium text-slate-700">CPMの推移（表示中の記録）</h3>
      <div className="h-44 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 0, left: -15 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="record" tick={{ fontSize: 11 }} tickFormatter={(v) => `#${v}`} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip labelFormatter={(v) => `記録 #${v}`} formatter={(v) => [v, 'CPM']} />
            <Line type="linear" dataKey="cpm" name="CPM" stroke="#2563eb" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

function TypingLandRecords({ selectedChildId, facilityId, accountId }) {
  const [section, setSection] = useState('learning')
  const [page, setPage] = useState(1)
  const [refresh, setRefresh] = useState(0)
  const lastAccount = useRef(null)
  const [request, setRequest] = useState({ key: '', data: null, error: '' })
  const requestKey = `${facilityId}:${selectedChildId}:${accountId}:${section}:${page}:${refresh}`
  const facility = Number(facilityId)
  const child = selectedChildId ? Number(selectedChildId) : null
  const valid = Number.isSafeInteger(facility) && facility > 0 && (child === null || (Number.isSafeInteger(child) && child > 0)) && Number(accountId) > 0

  useEffect(() => {
    if (!valid) return
    let active = true
    async function load() {
      try {
        const api = window.electronAPI?.laravel_typingLand_manage
        if (typeof api !== 'function') throw new Error('閲覧APIが利用できません。Electronの再起動・preloadの再ビルドを確認してください。')
        const getPage = async (requestedPage) => {
          if (!active) throw new Error('取得対象が変更されました。')
          const result = await api({ op: 'records', id: accountId, facility_id: facility, children_id: child, section, page: requestedPage, include_save_text: true })
          if (result?.success !== true) throw new Error(result?.message || '記録を取得できませんでした。')
          const data = result.data
          if (!['active', 'inactive'].includes(data?.account_status) || Number(data?.typing_user_id) !== Number(accountId) || Number(data?.facility_id) !== facility || (data?.children_id == null ? null : Number(data.children_id)) !== child ||
            data.section !== section || data.current_page !== requestedPage || !Array.isArray(data.rows)) {
            throw new Error('記録の応答が正しくありません。')
          }
          return data
        }
        const first = await getPage(section === 'stages' ? 1 : page)
        const data = section === 'stages' ? await loadStagePages(first, getPage) : first
        if (!active) return
        // The selected account may change between learning pages without a revision change.
        if (section === 'learning' && page > 1 &&
            (lastAccount.current !== data.typing_user_id || page > data.last_page)) {
          lastAccount.current = data.typing_user_id
          setPage(1)
          return
        }
        lastAccount.current = data.typing_user_id
        setRequest({ key: requestKey, data, error: '' })
      } catch (err) {
        if (active) setRequest({ key: requestKey, data: null, error: err?.message || '記録を取得できませんでした。' })
      }
    }
    void load()
    return () => { active = false }
  }, [valid, facility, child, section, page, requestKey])

  const current = request.key === requestKey ? request : null
  const data = current?.data
  const loading = valid && !current
  const changeSection = (value) => { setSection(value); setPage(1) }
  const reload = () => { setPage(1); setRefresh(v => v + 1) }

  return (
    <section className="space-y-4 p-4 text-slate-800">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Keyboard size={21} className="text-blue-600" />タイピングランド 学習記録</h2>
        <button type="button" onClick={reload} disabled={!valid || loading} className={button}>
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} /> 最新情報を取得
        </button>
      </header>
      {!valid && <div className="rounded border border-amber-200 bg-amber-50 p-4 text-sm">施設と児童を選択してください。</div>}
      {loading && <p role="status" className="rounded border p-6 text-center text-sm text-slate-500">学習記録を取得中...</p>}
      {current?.error && <div role="alert" className="flex items-start gap-2 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle size={18} className="shrink-0" />{current.error}</div>}
      {data?.state === 'unlinked' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {data.account_status === 'admin_required'
            ? 'この施設では使用できるアカウントが設定されていません。'
            : 'この児童にはタイピングランドアカウントが登録されていません。'}
          <div className="mt-1">{data.account_status === 'admin_required'
            ? '管理者がFilamentで使用アカウントと所属施設を確認してください。旧アカウントの学習記録は保持されます。'
            : '管理者に児童との紐付けを依頼してください。'}</div>
        </div>
      )}
      {data?.summary && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold">{display(data.summary.player_name ?? data.summary.user_name)}</h3>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800">{data.account_status === 'active' ? '有効' : '無効'}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">TypingLand利用者ID：{data.typing_user_id}（全所属施設共通）</p>
              {data.summary.nickname && <p className="text-xs text-slate-600">ニックネーム：{display(data.summary.nickname)}</p>}
            </div>
            <div className="text-xs leading-relaxed text-slate-600">
              <div>最終保存：{savedAt(data.summary.updated_at)} (JST)</div>
              <div>保存元：{data.summary.save_origin === 'other_facility' ? '他の所属施設' : data.summary.save_origin === 'current_facility' ? 'この施設' : '—'}</div>
              <div>PC：{display(data.summary.pc_name)}　更新番号：{display(data.summary.revision)}</div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat label="累計正解数" value={data.summary.level_correct_num} unit="回" />
            <Stat label="学習記録" value={data.summary.history_count} unit="件" />
            <Stat label="バッジ" value={data.summary.badge_count} unit="個" />
            <Stat label="最終ステージID" value={data.summary.last_play_stage_id} />
          </div>
        </div>
      )}
      {data?.state === 'unsaved' && <p className="rounded border bg-slate-50 p-4 text-sm">利用者は登録されていますが、まだセーブデータがありません。</p>}
      {data?.state === 'saved' && (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span>セーブデータ</span>
            {typeof data.save_text === 'string' && data.save_text.trim() ? (
              <CopyButton text={data.save_text.trim()} title="セーブデータをコピー" className={button} />
            ) : <span className="text-slate-500">コピーできるセーブデータの原本がありません。</span>}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2" aria-label="記録表示切替">
              {[['learning', '学習履歴'], ['stages', 'ステージ進捗']].map(([value, label]) => (
                <button key={value} type="button" aria-pressed={section === value} onClick={() => changeSection(value)}
                  className={`rounded border px-3 py-1.5 text-sm ${section === value ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 hover:bg-slate-100'}`}>{label}</button>
              ))}
            </div>
            {section === 'learning' && <span className="text-sm text-slate-500">{count(data.total)}件</span>}
          </div>
          {section === 'learning' ? (
            <>
              <CpmChart rows={data.rows} />
              <RecordTable rows={data.rows} />
              <div className="flex items-center justify-between gap-2 text-sm">
                <button className={button} type="button" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>前へ</button>
                <span className="tabular-nums text-slate-600">{page} / {data.last_page} ページ</span>
                <button className={button} type="button" disabled={page >= data.last_page} onClick={() => setPage(p => p + 1)}>次へ</button>
              </div>
            </>
          ) : <StageProgress rows={data.rows} />}
        </>
      )}
    </section>
  )
}

// Scope change remounts the request state; no stale records from another child/ facility.
export default function TypingLand(props) {
  return <TypingLandRecords key={`${props.facilityId}:${props.selectedChildId}:${props.accountId}`} {...props} />
}
