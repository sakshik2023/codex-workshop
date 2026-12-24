var test = require('node:test');
var assert = require('node:assert');
var store = require('../lib/store');
var app = require('../server');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

store.write = function () {}; // never touch data/db.json

async function call(path, body, raw) {
  var server = app.listen(0);
  await new Promise(function (r) { server.once('listening', r); });
  try {
    var res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: raw !== undefined ? raw : JSON.stringify(body)
    });
    return { status: res.status, text: await res.text() };
  } finally {
    server.close();
  }
}

var line = [{ id: 1, qty: 1 }];
var badOrders = {
  'status cancelled': { items: line, status: 'cancelled' },
  'negative quantity': { items: [{ id: 1, qty: -5 }] },
  'zero quantity': { items: [{ id: 1, qty: 0 }] },
  'fractional quantity': { items: [{ id: 1, qty: 2.9 }] },
  'unknown payment mode': { items: line, paymentMode: 'cheque' },
  'items not a list': { items: 'abc' },
  'null order line': { items: [null] },
  'customer name not text': { items: line, customer: 5 },
  'unknown customer': { items: line, customerId: 999 }
};

Object.keys(badOrders).forEach(function (name) {
  test('order rejected: ' + name, async function () {
    assert.strictEqual((await call('/api/orders', badOrders[name])).status, 400);
  });
});

test('settlement rejects unknown mode and non-text note', async function () {
  assert.strictEqual((await call('/api/customers/1/settle', { amount: 1, mode: '<b>' })).status, 400);
  assert.strictEqual((await call('/api/customers/1/settle', { amount: 1, note: {} })).status, 400);
});

test('price preview survives a null line and ignores fractions', async function () {
  var res = await call('/api/pricing/preview', { items: [null, { id: 1, qty: 1.5 }] });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(JSON.parse(res.text).totals.total, 0);
});

test('malformed JSON does not leak a stack trace', async function () {
  var res = await call('/api/orders', null, '{bad');
  assert.strictEqual(res.status, 400);
  assert.doesNotMatch(res.text, /node_modules|at /);
});

test('a zero credit limit blocks credit', function () {
  var db = { customers: [{ id: 1, name: 'A', creditLimit: 0 }] };
  assert.strictEqual(ledger.chargeOrderToKhata(db, 1, 10).ok, false);
  assert.strictEqual(ledger.listCustomers(db)[0].creditLimit, 0);
});

test('a zero reorder level is respected', function () {
  var summary = inventory.summarize([{ stock: 3, price: 1, reorderLevel: 0 }]);
  assert.strictEqual(summary.lowStockCount, 0);
});

test('order search accepts #1001', function () {
  var db = { orders: [{ id: 1001, date: '01/01/2022' }] };
  assert.strictEqual(orders.list(db, { search: '#1001' }).length, 1);
});
