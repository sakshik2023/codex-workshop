var test = require('node:test');
var assert = require('node:assert/strict');
var app = require('../server');

test('admin export requires the configured ADMIN_KEY header', async function () {
  var previousAdminKey = process.env.ADMIN_KEY;
  var server = app.listen(0);

  try {
    await new Promise(function (resolve) {
      server.once('listening', resolve);
    });

    var address = server.address();
    var url = 'http://127.0.0.1:' + address.port + '/api/admin/export';

    delete process.env.ADMIN_KEY;
    var unsetResponse = await fetch(url);
    assert.equal(unsetResponse.status, 503);

    process.env.ADMIN_KEY = 'test-only-admin-key';
    var missingHeaderResponse = await fetch(url);
    assert.equal(missingHeaderResponse.status, 403);

    var wrongHeaderResponse = await fetch(url, {
      headers: { 'x-admin-key': 'wrong-test-key' }
    });
    assert.equal(wrongHeaderResponse.status, 403);

    var correctHeaderResponse = await fetch(url, {
      headers: { 'x-admin-key': process.env.ADMIN_KEY }
    });
    assert.equal(correctHeaderResponse.status, 200);
  } finally {
    if (previousAdminKey === undefined) delete process.env.ADMIN_KEY;
    else process.env.ADMIN_KEY = previousAdminKey;

    await new Promise(function (resolve, reject) {
      server.close(function (err) {
        if (err) reject(err);
        else resolve();
      });
    });
  }
});
