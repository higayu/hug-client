import ChildBinding from '../ChildBinding'
import AccountRecords from '../AccountRecords'
import SaveDataList from '../SaveDataList'

const button = 'rounded border border-gray-300 px-3 py-1 disabled:opacity-50'
const input = 'rounded border border-gray-300 p-2 w-full'

export default function DetailPage({ children, child, facility, data, account, selected, chooseAccount, back, busy, candidate, setCandidate, unassigned, draft, setDraft, mutate, catalogReady }) {
  const expected = account?.children_id ?? (child || null)
  const edit = (a) => setDraft({id:a.id,name:a.name,facility_ids:a.facilities.map(f=>f.id)})
  return <section className="space-y-2"><h3 className="font-semibold">{children.find(c=>String(c.id)===child)?.name || '児童未設定アカウント'}</h3>
      {!data ? <p>管理情報を取得中、または施設未選択です。</p> : selected !== null && !account ? <div className="space-y-2"><p>このアカウントは現在の一覧にありません。再取得してください。</p><button type="button" className={button} onClick={back}>一覧へ戻る</button></div> : <>
        {!account && <button className={button} disabled={busy} onClick={()=>setDraft({id:null,name:'',facility_ids:data.facilities.some(f=>String(f.id)===facility)?[Number(facility)]:[]})}>＋ 新規登録</button>}
        {!account && child && <div className="flex gap-2"><select className={input} aria-label="紐付け候補" disabled={busy} value={candidate} onChange={e=>setCandidate(e.target.value)}><option value="">既存の未設定アカウントを選択</option>{unassigned.map(a=><option key={a.id} value={a.id}>{a.name} (#{a.id})</option>)}</select><button className={button} disabled={busy||!candidate} onClick={()=>{if(window.confirm('このアカウントを選択中の児童に紐付けますか？')) mutate('bind',{id:candidate,expected_children_id:null,children_id:child})}}>紐付け</button></div>}
        {!account ? <SaveDataList accounts={data.accounts} busy={busy} select={chooseAccount}/> : <div className="space-y-3">
          <button className={button} disabled={busy} onClick={back}>← アカウント一覧へ</button>
          <div className="rounded border p-3 space-y-2"><strong>{account.name} (#{account.id})</strong><p>{account.facilities.map(f=>f.name).join(' / ')}</p><div className="flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={()=>edit(account)}>名前・施設編集</button>{account.is_active ? <button className={button} disabled={busy} onClick={()=>{if(window.confirm('使用を停止しますか？'))mutate('deactivate',{id:account.id,expected_children_id:expected})}}>無効化</button> : <button className={button} disabled={busy} onClick={()=>setDraft({id:account.id,name:account.name,facility_ids:account.facilities.map(f=>f.id),activate:true})}>使用する</button>}</div></div>
        </div>}
        {draft && <div className="rounded border border-blue-400 p-3 space-y-2"><h4>{draft.activate?'使用する施設を選択':draft.id?'アカウント編集':'新規登録'}</h4><input className={input} aria-label="アカウント名" maxLength={100} value={draft.name} disabled={busy||draft.activate} onChange={e=>setDraft(d=>({...d,name:e.target.value}))}/>{data.facilities.map(f=><label key={f.id} className="block"><input type="checkbox" disabled={busy} checked={draft.facility_ids.includes(f.id)} onChange={e=>setDraft(d=>({...d,facility_ids:e.target.checked?[...d.facility_ids,f.id]:d.facility_ids.filter(id=>id!==f.id)}))}/> {f.name}</label>)}<div className="flex flex-wrap gap-2">{draft.id && !draft.activate && <button className={button} disabled={busy||!draft.name.trim()} onClick={()=>mutate('name',{id:draft.id,expected_children_id:expected,name:draft.name})}>名前保存</button>}<button className={button} disabled={busy||!draft.facility_ids.length||(!draft.id&&!draft.name.trim())} onClick={()=>mutate(draft.activate?'activate':draft.id?'facilities':'create',{id:draft.id,expected_children_id:expected,children_id:expected,name:draft.name,facility_ids:draft.facility_ids})}>{draft.activate?'使用切替を確定':draft.id?'施設保存':'登録'}</button><button className={button} disabled={busy} onClick={()=>setDraft(null)}>キャンセル</button></div></div>}
        {account && <ChildBinding key={account.id} account={account} children={children} catalogReady={catalogReady} busy={busy} mutate={mutate}/> }
        {account && <AccountRecords key={`${facility}:${child}:${account.id}:${account.revision}`} facilityId={facility} selectedChildId={child} accountId={account.id}/>}
      </>}
      </section>
}
