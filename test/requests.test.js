var test = require('node:test');
var assert = require('node:assert');
var store = require('../lib/store');
var app = require('../server');
var dates = require('../lib/dates');

store.write = function () {}; // never touch data/db.json

async function call(path, options) {
  var server = app.listen(0);
  await new Promise(function (r) { server.once('listening', r); });
  try {
    var res = await fetch('http://127.0.0.1:' + server.address().port + path, options);
    await res.text();
    return res;
  } finally {
    server.close();
  }
}
function post(path, body) {
  return call(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
}

var line = [{ id: 2, qty: 1 }];
var rejected = {
  'boolean quantity': ['/api/orders', { items: [{ id: 2, qty: true }] }],
  'text customer id': ['/api/orders', { items: line, customerId: 'abc' }],
  'very long name': ['/api/orders', { items: line, customer: 'x'.repeat(101) }],
  'boolean settlement': ['/api/customers/1/settle', { amount: true }],
  'array settlement': ['/api/customers/1/settle', { amount: [5] }],
  'hex settlement': ['/api/customers/1/settle', { amount: '0x10' }],
  'object cancel reason': ['/api/orders/1008/cancel', { reason: { a: 1 } }]
};
Object.keys(rejected).forEach(function (name) {
  test('rejects ' + name, async function () {
    assert.strictEqual((await post(rejected[name][0], rejected[name][1])).status, 400);
  });
});

test('a cross-site form post cannot cancel an order', async function () {
  var res = await call('/api/orders/1007/cancel', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }
  });
  assert.strictEqual(res.status, 415);
});

test('bad or reversed date filters return an error', async function () {
  assert.strictEqual((await call('/api/orders?from=abc')).status, 400);
  assert.strictEqual((await call('/api/orders?from=2022-03-01&to=2022-01-01')).status, 400);
  assert.strictEqual((await call('/api/orders?from=2022-01-01&to=2022-01-31')).status, 200);
});

test('unknown API paths return JSON and safe headers are set', async function () {
  var res = await call('/api/nope');
  assert.strictEqual(res.status, 404);
  assert.match(res.headers.get('content-type'), /json/);
  assert.strictEqual(res.headers.get('x-frame-options'), 'DENY');
  assert.strictEqual(res.headers.get('x-powered-by'), null);
});

test('today uses the date in India', function (t) {
  t.mock.timers.enable({ apis: ['Date'], now: Date.UTC(2022, 0, 1, 20, 0) });
  assert.strictEqual(dates.today(), '02/01/2022');
});
