var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var orders = require('../lib/orders');

function order(status) {
  return { id: 1, date: '01/01/2022', status: status, coupon: '', discount: 0, total: 590, customer: 'Shop',
    items: [{ name: 'Tea', hsn: '0902', price: 500, qty: 1 }] };
}

test('cancelled order is not presented as a tax invoice', function () {
  var html = invoice.render(order('cancelled'));
  assert.match(html, /not a valid tax invoice/);
  assert.doesNotMatch(html, /class="badge">Tax Invoice/);
});

test('invoice shows separate CGST and SGST and the customer GSTIN', function () {
  var html = invoice.render(order('completed'), { gstin: '27ABC' });
  var calc = invoice.computeInvoiceFigures(order('completed'));
  assert.match(html, new RegExp('<td>CGST</td><td class="r">₹' + calc.cgst.toFixed(2)));
  assert.match(html, new RegExp('<td>SGST</td><td class="r">₹' + calc.sgst.toFixed(2)));
  assert.match(html, /GSTIN: 27ABC/);
});

test('only a pending order can be completed', function () {
  var db = { orders: [order('pending')] };
  assert.strictEqual(orders.complete(db, 1).ok, true);
  assert.strictEqual(db.orders[0].status, 'completed');
  assert.strictEqual(orders.complete(db, 1).ok, false);
});
