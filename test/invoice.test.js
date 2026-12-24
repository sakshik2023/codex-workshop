var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty) {
  return { id: 1, name: 'Item', sku: 'T', hsn: hsn, price: price, qty: qty };
}

// Modelled on the orders named in the ticket
var cases = {
  '#1001': { coupon: '', items: [item('0902', 140, 2), item('0713', 165, 2)], expected: [66.9, 0, 676.9] },
  '#1002': { coupon: 'SAVE10', items: [item('1006', 640, 1), item('1512', 190, 2)], expected: [45.9, 102, 963.9] },
  '#1004': { coupon: 'SAVE10', items: [item('1508', 1120, 2)], expected: [104.5, 150, 2194.5] },
  '#1008': { coupon: '', items: [item('0902', 140, 1), item('2106', 180, 2)], expected: [90, 0, 590] }
};

Object.keys(cases).forEach(function (id) {
  var c = cases[id];
  test('invoice matches checkout for ' + id, function () {
    var inv = invoice.computeInvoiceFigures({ items: c.items, coupon: c.coupon });
    var billed = pricing.computeTotals(c.items, c.coupon);
    assert.deepStrictEqual([inv.tax, inv.discount, inv.total], c.expected);
    assert.deepStrictEqual([inv.tax, inv.discount, inv.total], [billed.tax, billed.discount, billed.total]);
  });
});
