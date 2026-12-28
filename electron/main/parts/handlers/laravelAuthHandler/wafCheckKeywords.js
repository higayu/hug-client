const client = require('../../../../../src/laravelApiClient');
const { executeAuthenticatedOperation } = require('./auth/authenticated');
const { formatError, unwrapData } = require('./auth/utils');

async function listHandler() {
  try {
    const result = await executeAuthenticatedOperation(
      () => client.get('/waf-check-keywords'),
      'チェックワードを取得できませんでした。',
    );
    if (result?.success === false) return result;
    const body = unwrapData(result);
    const rows = Array.isArray(body) ? body : body?.data;
    if (body?.success === false || !Array.isArray(rows)) {
      throw new Error('チェックワードの応答が正しくありません。');
    }
    return { success: true, data: rows };
  } catch (error) {
    return formatError(error, 'チェックワードを取得できませんでした。');
  }
}

module.exports = { listHandler };
