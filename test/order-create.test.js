var test = require('node:test');
var assert = require('node:assert');
var orders = require('../lib/orders');

test('new orders cannot be created with cancelled status', function () {
  var db = { nextOrderId: 1, orders: [] };
  var order = orders.add(db, {
    status: 'cancelled',
    items: [{ id: 1, qty: 1 }]
  });

  assert.strictEqual(order.status, 'completed');
  assert.strictEqual(db.orders[0].status, 'completed');
});
