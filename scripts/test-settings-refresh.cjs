const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const project = path.join(__dirname, '..');
const compiled = esbuild.buildSync({ entryPoints: [path.join(project, 'renderer/src/store/slices/authSlice.js')], bundle: true, platform: 'node', format: 'cjs', write: false }).outputFiles[0].text;
const loaded = { exports: {} };
vm.runInNewContext(compiled, { module: loaded, exports: loaded.exports, console, process, AbortController, setTimeout, clearTimeout });
const { default: reducer, clearLaravelAuthentication, fetchLaravelAuthState } = loaded.exports;

test('server switch rejects an outstanding authentication result from the old server', () => {
  let state = reducer(undefined, fetchLaravelAuthState.pending('old'));
  state = reducer(state, clearLaravelAuthentication());
  state = reducer(state, fetchLaravelAuthState.fulfilled({ user: { staff_id: 9 } }, 'old'));
  assert.equal(state.authenticated, false);
  assert.equal(state.user, null);
  state = reducer(state, fetchLaravelAuthState.pending('new'));
  state = reducer(state, fetchLaravelAuthState.fulfilled({ user: { staff_id: 10 } }, 'new'));
  assert.equal(state.user.staff_id, 10);
  state = reducer(state, fetchLaravelAuthState.rejected(new Error('late failure'), 'old'));
  assert.equal(state.authenticated, true);
});

test('settings notifications reach every live BrowserWindow', () => {
  const received = [];
  const windows = [false, true, false].map((destroyed, index) => ({ isDestroyed: () => destroyed, webContents: { send: (...args) => received.push([index, ...args]) } }));
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync(path.join(project, 'electron/main/parts/readfile/settingsChanged.js'), 'utf8'), {
    module, exports: module.exports, require: () => ({ BrowserWindow: { getAllWindows: () => windows } }),
  });
  module.exports.notifySettingsChanged(true);
  assert.equal(received.length, 2);
  assert.deepEqual(received.map(row => row[0]), [0, 2]);
  assert.equal(received[0][1], 'app-settings-changed');
  assert.equal(received[0][2].serverChanged, true);
});
