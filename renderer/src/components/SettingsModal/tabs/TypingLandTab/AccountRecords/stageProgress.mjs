// Observed in TypingLand 1.2.4.0 saves. ID 10 is intentionally not a world.
export const WORLD_MASTER = [...Array.from({ length: 9 }, (_, i) => ({
  id: i + 1, name: `ワールド${i + 1}`,
})), { id: 11, name: 'にほんご' }]

export const stageName = (status) => ({
  '-2': '未開放', '-1': 'ロック中', '0': 'プレイ可能', '1': '★1', '2': '★2', '3': '★3',
}[String(status)] ?? '不明')

function readStatus(value) {
  if (typeof value === 'number' || (typeof value === 'string' && /^(-2|-1|[0-3])$/.test(value))) {
    const n = Number(value)
    if (Number.isInteger(n) && n >= -2 && n <= 3) return n
  }
  return null
}

function isCrown(value) {
  return value === true || value === 1 || value === '1' || value === 'true'
}

/** Missing records are unknown, not unplayed. Exclude reserved IDs from denominators. */
export function groupStages(rows) {
  const byId = new Map(rows.map(row => [row.stage_index, row]))
  const knownIds = new Set()
  const worlds = WORLD_MASTER.map(world => {
    const stages = Array.from({ length: 9 }, (_, i) => {
      const number = i + 1
      const id = world.id * 10 + number
      knownIds.add(id)
      const row = byId.get(id)
      return { id, number, status: readStatus(row?.stage_status), crown: isCrown(row?.crown) }
    })
    return {
      ...world, stages,
      cleared: stages.filter(stage => stage.status > 0).length,
      crowns: stages.filter(stage => stage.crown).length,
      unknown: stages.filter(stage => stage.status === null).length,
    }
  })
  // Do not silently discard a newly used/reserved index.
  const unexpected = rows.filter(row => !knownIds.has(row.stage_index) &&
    (readStatus(row.stage_status) !== -2 || isCrown(row.crown)))
  return { worlds, unexpected }
}

/** Read existing 50-row API pages. Reject mixed revisions instead of drawing a mixed snapshot. */
export async function loadStagePages(first, getPage) {
  if (first.state !== 'saved') return first
  const { total, per_page: perPage, last_page: lastPage } = first
  const account = first.typing_user_id
  const revision = first.summary?.revision
  const updated = first.summary?.updated_at
  if (!Number.isSafeInteger(total) || total < 0 || total > 1000 ||
      !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100 ||
      lastPage !== Math.max(1, Math.ceil(total / perPage)) || first.current_page !== 1 ||
      !Number.isSafeInteger(account) || account < 1 || revision == null) throw new Error('ステージの件数・更新番号が正しくありません。')
  const rows = []
  for (let page = 1; page <= lastPage; page++) {
    const part = page === 1 ? first : await getPage(page)
    if (part.state !== 'saved' || part.facility_id !== first.facility_id ||
        part.children_id !== first.children_id || part.section !== 'stages' ||
        part.account_status !== first.account_status || part.typing_user_id !== account ||
        part.current_page !== page || part.summary?.revision !== revision ||
        part.summary?.updated_at !== updated || part.total !== total ||
        part.per_page !== perPage || part.last_page !== lastPage) {
      throw new Error('取得中に使用アカウントまたはステージデータが更新されました。最新情報を取得し直してください。')
    }
    if (!Array.isArray(part.rows) || part.rows.length !== Math.min(perPage, total - rows.length)) {
      throw new Error('ステージデータの件数が一致しません。')
    }
    for (const row of part.rows) {
      if (row?.stage_index !== rows.length) throw new Error('ステージIndexが欠落または重複しています。')
      rows.push(row)
    }
  }
  return { ...first, rows }
}
