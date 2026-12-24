var express = require('express');
var store = require('../lib/store');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var dates = require('../lib/dates');

var router = express.Router();

router.get('/orders', function (req, res) {
  var db = store.read();
  var filters = {
    status: req.query.status || 'all',
    search: req.query.search || '',
    from: req.query.from || '',
    to: req.query.to || ''
  };
  var from = filters.from ? dates.normalizeDateKey(filters.from) : '';
  var to = filters.to ? dates.normalizeDateKey(filters.to) : '';
  var valid = function (d) { return !d || (/^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d))); };
  if (!valid(from) || !valid(to)) {
    return res.status(400).json({ error: 'Enter dates as YYYY-MM-DD or DD/MM/YYYY' });
  }
  if (from && to && from > to) {
    return res.status(400).json({ error: 'The From date is after the To date' });
  }
  res.json(orders.list(db, filters));
});

router.get('/orders/:id', function (req, res) {
  var db = store.read();
  var o = orders.get(db, req.params.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  res.json(o);
});

router.post('/orders', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var items = [];

  if (!Array.isArray(body.items) || !body.items.length) {
    return res.status(400).json({ error: 'Pick at least one item to place an order' });
  }

  var status = body.status || 'completed';
  if (status !== 'completed' && status !== 'pending') {
    return res.status(400).json({ error: 'Status must be completed or pending' });
  }
  var paymentMode = String(body.paymentMode || 'cash').toLowerCase();
  if (['cash', 'upi', 'khata'].indexOf(paymentMode) === -1) {
    return res.status(400).json({ error: 'Payment mode must be cash, upi or khata' });
  }
  if (body.customer != null && typeof body.customer !== 'string') {
    return res.status(400).json({ error: 'Customer name must be text' });
  }

  if (body.customer && body.customer.length > 100) {
    return res.status(400).json({ error: 'Customer name must be 100 characters or fewer' });
  }
  var rawId = body.customerId;
  if (rawId != null && rawId !== '' && !/^[1-9]\d*$/.test(String(rawId))) {
    return res.status(400).json({ error: 'Invalid customer ID' });
  }

  for (var i = 0; i < body.items.length; i++) {
    if (!body.items[i]) {
      return res.status(400).json({ error: 'Invalid order line' });
    }
    var p = inventory.find(db.products, body.items[i].id);
    if (!p) {
      return res.status(400).json({ error: 'Unknown product ID ' + body.items[i].id });
    }
    var rawQty = body.items[i].qty;
    var q = typeof rawQty === 'number' || typeof rawQty === 'string' ? Number(rawQty) : NaN;
    if (!Number.isInteger(q) || q < 1) {
      return res.status(400).json({ error: 'Quantity must be a whole number of 1 or more' });
    }

    // Note: hsn is stored on line items; tax slab is resolved via lib/tax.js
    items.push({
      id: p.id,
      sku: p.sku,
      name: p.name,
      hsn: p.hsn,
      price: p.price,
      qty: q
    });
  }

  var stock = inventory.check(db.products, items);
  if (!stock.ok) {
    return res.status(409).json({ error: stock.msg });
  }

  var sub = pricing.subtotal(items);
  var rawCoupon = coupons.normalizeCode(body.coupon);
  if (rawCoupon) {
    var checkCoupon = coupons.validate(rawCoupon, sub);
    if (!checkCoupon.valid) {
      return res.status(400).json({ error: checkCoupon.error });
    }
  }

  var totals = pricing.computeTotals(items, rawCoupon);
  var customerName = (body.customer || '').trim() || 'Walk-in';
  var customerId = body.customerId ? Number(body.customerId) : null;

  if (customerId) {
    var custObj = ledger.findCustomer(db, customerId);
    if (!custObj) {
      return res.status(400).json({ error: 'Customer account not found' });
    }
    customerName = custObj.name;
  }

  if (paymentMode === 'khata') {
    if (!customerId) {
      return res.status(400).json({ error: 'Select a registered Khata customer account for credit billing' });
    }
    var khataRes = ledger.chargeOrderToKhata(db, customerId, totals.total);
    if (!khataRes.ok) {
      return res.status(409).json({ error: khataRes.error });
    }
  }

  inventory.reserve(db.products, items);

  var order = orders.add(db, {
    customer: customerName,
    customerId: customerId,
    paymentMode: paymentMode,
    status: status,
    items: items,
    coupon: rawCoupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  });

  store.appendAudit(db, 'ORDER_CREATED', 'Order #' + order.id + ' (' + customerName + ') ₹' + order.total.toFixed(2));
  store.write(db);

  res.status(201).json(order);
});

router.post('/orders/:id/complete', function (req, res) {
  var db = store.read();
  var result = orders.complete(db, req.params.id);
  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }
  store.appendAudit(db, 'ORDER_COMPLETED', 'Order #' + result.order.id + ' completed');
  store.write(db);
  res.json(result.order);
});

router.post('/orders/:id/cancel', function (req, res) {
  var db = store.read();
  var reason = (req.body && req.body.reason) ? req.body.reason : 'Cancelled from order desk';
  if (typeof reason !== 'string' || reason.length > 200) {
    return res.status(400).json({ error: 'Reason must be text of 200 characters or fewer' });
  }
  var result = orders.cancel(db, req.params.id, reason);

  if (!result.ok) {
    return res.status(400).json({ error: result.error });
  }

  store.appendAudit(db, 'ORDER_CANCELLED', 'Order #' + result.order.id + ' cancelled');
  store.write(db);

  res.json(result.order);
});

module.exports = router;
