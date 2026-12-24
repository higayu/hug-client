const button = 'rounded border border-gray-300 px-3 py-1 disabled:opacity-50'

export default function SaveDataList({ accounts, busy, select }) {
  return <>
        {accounts.map(a=><article key={a.id} className="rounded border p-3 space-y-2"><div className="flex justify-between"><strong>{a.name} (#{a.id})</strong><span className={a.is_active?'text-green-700':'text-gray-500'}>{a.is_active?'有効':'無効'}</span></div><p className="text-sm">{a.facilities.map(f=>f.name).join(' / ') || '所属なし'}<br/>Player ID: {a.player_id ?? '未保存'} ／ Revision: {a.revision ?? '-'}<br/>保存日時: {a.saved_at ?? '-'} ／ 履歴: {a.history_count}</p><div><button className={button} disabled={busy} onClick={()=>select(a)}>詳細を見る</button></div></article>)}
        {!accounts.length && <p>登録アカウントはありません。</p>}
  </>
}
