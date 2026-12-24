const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');

function mockHandler(response) {
  const calls = [];
  const module = { exports: {} };
  const source = readFileSync(resolve(__dirname, '../../electron/main/parts/handlers/laravelAuthHandler/typingLand.js'), 'utf8');
  vm.runInNewContext(source, {
    module,
    require(id) {
      if (id.endsWith('/laravelApiClient')) return {
        get: async (path, config) => { calls.push({ path, config }); return response; },
      };
      if (id === './auth/authenticated') return { executeAuthenticatedOperation: (fn) => fn() };
      if (id === './auth/utils') return {
        unwrapData: (value) => value.data,
        formatError: (error) => ({ success: false, message: error.message }),
      };
      throw new Error('Unexpected dependency: ' + id);
    },
  });
  return { handler: module.exports.getRecordsHandler, calls };
}
const payload = { facility_id: '10', children_id: 101, section: 'learning', page: 2 };
const response = { success: true, data: {
  facility_id: 10, children_id: 101, section: 'learning', current_page: 2, state: 'saved', account_status: 'active', typing_user_id: 40, summary: { revision: 3, save_origin: 'other_facility' }, rows: [],
} };

test('IPC uses only staff-authenticated fixed GET route and sanitized scope', async () => {
  const { handler, calls } = mockHandler(response);
  const result = await handler(null, { ...payload, method: 'DELETE', url: '/other', api_key: 'ignored' });
  assert.equal(result.success, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, '/child-typing-land');
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].config.params)), {
    facility_id: 10, children_id: 101, section: 'learning', page: 2, per_page: 50,
  });
});
test('invalid scope and section are rejected before requesting Laravel', async () => {
  const { handler, calls } = mockHandler(response);
  for (const change of [{ facility_id: 0 }, { children_id: null }, { section: '../users' }, { page: 0 }]) {
    assert.equal((await handler(null, { ...payload, ...change })).success, false);
  }
  assert.equal(calls.length, 0);
});
test('foreign scope or malformed response does not reach renderer as success', async () => {
  for (const data of [{ ...response.data, facility_id: 20 }, { ...response.data, children_id: 102 }, { ...response.data, rows: null }]) {
    const { handler } = mockHandler({ success: true, data });
    assert.equal((await handler(null, payload)).success, false);
  }
});
test('API authorization error is preserved', async () => {
  const { handler } = mockHandler({ success: false, message: 'Forbidden' });
  const result = await handler(null, payload);
  assert.equal(result.success, false);
  assert.equal(result.message, 'Forbidden');
});

test('rejects obsolete response or inactive account masquerading as active', async () => {
  for (const data of [
    { ...response.data, typing_user_id: null },
    { ...response.data, account_status: 'admin_required' },
    { ...response.data, summary: {revision: 3, save_origin: null} },
    { ...response.data, account_status: undefined },
  ]) {
    const {handler} = mockHandler({success: true, data});
    assert.equal((await handler(null, payload)).success, false);
  }
});
test('unregistered and admin_required retain no account data', async () => {
  for (const account_status of ['unregistered','admin_required']) {
    const data = {...response.data, state:'unlinked', account_status, typing_user_id:null, summary:null};
    const {handler} = mockHandler({success:true,data});
    assert.equal((await handler(null,payload)).success,true);
  }
});
