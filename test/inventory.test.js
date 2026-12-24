var test = require('node:test');
var assert = require('node:assert');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'T-1', name: 'Item', hsn: '1006', price: 100, stock: stock, reserved: reserved || 0 };
}

// Same line shape that routes/orders.js stores
function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function check(p, qty) {
  return inventory.check([p], [line(p, qty)]).ok;
}

function placeAndCancel() {
  var p = product(5);
  var items = [line(p, 1)];
  var db = { products: [p], customers: [], orders: [{ id: 1, status: 'pending', paymentMode: 'cash', items: items }] };
  var seen = [[p.stock, p.reserved]];
  inventory.reserve(db.products, items);
  seen.push([p.stock, p.reserved]);
  var first = orders.cancel(db, 1);
  seen.push([p.stock, p.reserved]);
  var second = orders.cancel(db, 1);
  seen.push([p.stock, p.reserved]);
  return { seen: seen, first: first.ok, second: second.ok };
}

test('FIXED: check allows qty 1 when sellable is 1', function () {
  assert.strictEqual(check(product(1), 1), true);
});

test('CURRENT BEHAVIOUR: check rejects qty 2 when sellable is 1', function () {
  assert.strictEqual(check(product(1), 2), false);
});

test('CURRENT BEHAVIOUR: check allows qty 0 when sellable is 1', function () {
  assert.strictEqual(check(product(1), 0), true);
});

test('FIXED: stock 4 reserved 3 allows qty 1', function () {
  assert.strictEqual(check(product(4, 3), 1), true);
});

test('FIXED: cancel restores stock exactly once', function () {
  var r = placeAndCancel();
  // [stock, reserved]: before, after reserve, after cancel, after second cancel
  assert.deepStrictEqual(r.seen, [[5, 0], [4, 0], [5, 0], [5, 0]]);
  assert.strictEqual(r.first, true);
  assert.strictEqual(r.second, false);
});

test('two lines of one product cannot exceed sellable stock', function () {
  var p = product(1);
  assert.strictEqual(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});
