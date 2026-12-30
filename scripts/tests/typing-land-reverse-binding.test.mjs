import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { bindingPayload, filterAccounts, filterChildren, childName } from '../../renderer/src/components/SettingsModal/tabs/TypingLandTab/accountManagement.mjs'

const children = [{id:101,name:'児童 A'},{id:102,name:'児童 B'}]
const accounts = [
  {id:1,name:'old',children_id:null,player_id:'abcdef',facilities:[{name:'施設A'}]},
  {id:2,name:'new',children_id:101,player_id:'xyz',facilities:[{name:'施設B'}]},
]
test('search both directions (including full-width ID and child name)', () => {
  assert.deepEqual(filterChildren(children,'１０１'),[children[0]])
  assert.deepEqual(filterAccounts(accounts,children,'児童 A',false),[accounts[1]])
  assert.deepEqual(filterAccounts(accounts,children,'ABCDEF',true),[accounts[0]])
  assert.deepEqual(filterAccounts(accounts,children,'児童 A',true),[])
  assert.equal(childName(children,999),'児童 #999')
})
test('binding sends only exact unassigned user and selected permitted child', () => {
  assert.deepEqual(bindingPayload(accounts[0],'101',children),{id:1,expected_children_id:null,children_id:101})
  for (const target of ['', '999', '1.5', '-1']) assert.equal(bindingPayload(accounts[0],target,children),null)
  assert.equal(bindingPayload(accounts[1],'102',children),null)
})
function handler(response) {
  const calls = []
  const client = {
    get: async (path, options) => { calls.push({path,options});return response },
    patch: async (path, body) => { calls.push({path,body});return response },
  }
  const source = readFileSync(new URL('../../electron/main/parts/handlers/laravelAuthHandler/typingLand.js',import.meta.url),'utf8')
  const module = {exports:{}}
  vm.runInNewContext(source,{module,require(path) {
    if(path.endsWith('laravelApiClient'))return client
    if(path.endsWith('authenticated'))return {executeAuthenticatedOperation:fn=>fn()}
    if(path.endsWith('utils'))return {formatError:e=>({success:false,message:e.message}),unwrapData:r=>r.data}
    throw Error(path)
  }})
  return {calls,manage:module.exports.manageHandler}
}
const plain = x => JSON.parse(JSON.stringify(x))

test('account records opt in to exact original save text on the fixed scoped route', async () => {
  const text = '  original\r\nsecond-line\n '
  const {calls,manage}=handler({success:true,data:{save_text:text}})
  const args={op:'records',id:1,facility_id:10,children_id:101}
  assert.equal((await manage(null,{...args,include_save_text:true})).data.save_text,text)
  assert.deepEqual(plain(calls[0]),{path:'/child-typing-land-management/accounts/1/records',options:{params:{facility_id:10,children_id:101,section:'learning',page:1,per_page:50,include_save_text:1}}})
  await manage(null,args)
  assert.equal(Object.hasOwn(calls[1].options.params,'include_save_text'),false)
})
test('facility list uses existing JWT handler and fixed scope', async () => {
  const {calls,manage}=handler({success:true,data:{facility_id:10,scope:'facility_accounts',accounts:[]}})
  assert.equal((await manage(null,{op:'list_all',facility_id:'10',scope:'anything'})).success,true)
  assert.deepEqual(plain(calls[0]),{path:'/child-typing-land-management/accounts',options:{params:{facility_id:10,scope:'facility_accounts'}}})
  assert.equal((await manage(null,{op:'list_all',facility_id:'0'})).success,false)
  assert.equal(calls.length,1)
})
test('reject legacy or wrong-facility list response', async () => {
  for(const data of [{accounts:[]},{facility_id:11,scope:'facility_accounts',accounts:[]}]) {
    const {manage}=handler({success:true,data})
    assert.equal((await manage(null,{op:'list_all',facility_id:10})).success,false)
  }
})
test('reverse binding reuses existing PATCH without activation or save update', async () => {
  const {calls,manage}=handler({success:true,data:{id:1}})
  const result=await manage(null,{op:'bind',facility_id:10,...bindingPayload(accounts[0],'101',children)})
  assert.equal(result.success,true)
  assert.deepEqual(plain(calls),[{path:'/child-typing-land-management/accounts/1/bind',body:{facility_id:10,expected_children_id:null,children_id:101}}])
})
