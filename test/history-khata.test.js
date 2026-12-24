var test = require('node:test');
var assert = require('node:assert');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function history() {
  return { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
}
function ids(filters) {
  return orders.list(history(), filters).map(function (o) { return o.id; });
}
function khata() {
  return { nextSettlementId: 1, settlements: [], customers: [
    { id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }
  ] };
}

test('history is newest first', function () {
  assert.deepStrictEqual(ids({}), [1008, 1004, 1001]);
});

test('date range returns only orders inside it', function () {
  assert.deepStrictEqual(ids({ from: '2022-01-01', to: '2022-01-31' }), [1004]);
});

test('text settlement amount is added as a number', function () {
  var r = ledger.recordSettlement(khata(), 1, '500');
  assert.deepStrictEqual([r.customer.totalSettled, r.customer.balance], [1700, 732.01]);
});

test('invalid settlement amounts are rejected', function () {
  ['abc', '', '-5', '0', '0.001'].forEach(function (bad) {
    assert.strictEqual(ledger.recordSettlement(khata(), 1, bad).ok, false, bad);
  });
});
