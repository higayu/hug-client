import test from 'node:test'
import assert from 'node:assert/strict'
import { groupStages, loadStagePages, WORLD_MASTER } from '../../renderer/src/components/common/ChildKadai/TypingLand/stageProgress.mjs'

const rows = Array.from({length: 120}, (_, stage_index) => ({stage_index, stage_status: -2, crown: false}))
rows[11] = {stage_index: 11, stage_status: 3, crown: true}
rows[12] = {stage_index: 12, stage_status: 0, crown: false}
rows[21] = {stage_index: 21, stage_status: 2, crown: false}
rows[28] = {stage_index: 28, stage_status: -1, crown: false}
rows[111] = {stage_index: 111, stage_status: 3, crown: 1}
function page(n, overrides = {}) {
  return {facility_id: 1, children_id: 2, state: 'saved', account_status: 'active', typing_user_id: 40, section: 'stages',
    summary: {revision: 4, updated_at: '2026-12-21T00:00:00Z'},
    total: 120, current_page: n, per_page: 50, last_page: 3,
    rows: rows.slice((n-1)*50, n*50), ...overrides}
}
test('10 worlds, 90 stages, Japanese IDs and reserved indexes', () => {
  const {worlds, unexpected} = groupStages(rows)
  assert.equal(WORLD_MASTER.length, 10)
  assert.equal(worlds.flatMap(w => w.stages).length, 90)
  assert.equal(worlds[0].stages[0].id, 11)
  assert.equal(worlds[8].stages[8].id, 99)
  assert.equal(worlds[9].name, 'にほんご')
  assert.equal(worlds[9].stages[8].id, 119)
  assert.equal(worlds[0].cleared, 1)
  assert.equal(worlds[0].crowns, 1)
  assert.equal(worlds[1].stages[7].status, -1)
  assert.equal(worlds[9].crowns, 1)
  assert.equal(unexpected.length, 0)
})
test('missing/invalid records are not unplayed; unknown indices preserved', () => {
  const {worlds, unexpected} = groupStages([{stage_index: 101, stage_status: 2}, {stage_index: 11, stage_status: null, crown: 'false'}])
  assert.equal(worlds[0].unknown, 9)
  assert.equal(worlds[0].stages[0].crown, false)
  assert.equal(worlds[0].cleared, 0)
  assert.equal(unexpected[0].stage_index, 101)
})
test('all API pages including Japanese stages are fetched', async () => {
  const calls = []
  const result = await loadStagePages(page(1), async n => {calls.push(n); return page(n)})
  assert.deepEqual(calls, [2,3])
  assert.deepEqual(result.rows, rows)
})
test('mixed revision, scope, missing row, duplicate ID rejected', async () => {
  for (const overrides of [
    {summary: {revision: 5, updated_at: '2026-12-21T00:00:00Z'}},
    {facility_id: 99}, {children_id: 99}, {typing_user_id: 41}, {account_status:'admin_required'},
    {rows: rows.slice(50,99)}, {rows: rows.slice(49,99)},
  ]) {
    await assert.rejects(loadStagePages(page(1), async n => page(n, overrides)))
  }
})
test('unlinked and empty saves do not fetch further pages', async () => {
  const noFetch = async () => { throw Error('unexpected request') }
  const unlinked = {state:'unlinked',rows:[]}
  assert.equal(await loadStagePages(unlinked,noFetch),unlinked)
  const empty = page(1,{total:0,last_page:1,rows:[]})
  assert.deepEqual((await loadStagePages(empty,noFetch)).rows,[])
})
