const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../electron/main/parts/handlers/laravelAuthHandler/wafCheckKeywords.js'), 'utf8');
function setup(response, failure) {
  const calls = [];
  const module = { exports: {} };
  vm.runInNewContext(source, { module, exports: module.exports, require(name) {
    if (name.endsWith('laravelApiClient')) return { get: async (...args) => { calls.push(args); return response; } };
    if (name.endsWith('auth/authenticated')) return { executeAuthenticatedOperation: async fn => failure ?? fn() };
    if (name.endsWith('auth/utils')) return { unwrapData: result => result.data, formatError: error => ({ success: false, message: error.message }) };
    throw new Error(name);
  } });
  return { ...module.exports, calls };
}
test('authenticated read uses the fixed endpoint without accepting renderer URL or scope', async () => {
  const api = setup({ success: true, data: { success: true, data: [{ id: 1 }] } });
  const result = await api.listHandler(null, { url: '/other', company_id: 999 });
  assert.equal(result.success, true);
  assert.equal(result.data[0].id, 1);
  assert.deepEqual(api.calls, [['/waf-check-keywords']]);
});
test('empty list is valid; authentication failures and malformed responses are not empty success', async () => {
  assert.equal((await setup({ success: true, data: [] }).listHandler()).data.length, 0);
  const failure = { success: false, message: 'Unauthorized' };
  const api = setup(null, failure);
  assert.equal(await api.listHandler(), failure);
  assert.equal(api.calls.length, 0);
  assert.equal((await setup({ success: true, data: {} }).listHandler()).success, false);
});
