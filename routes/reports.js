var express = require('express');
var config = require('../config');
var store = require('../lib/store');
var reports = require('../lib/reports');
var pricing = require('../lib/pricing');
var coupons = require('../lib/coupons');
var crypto = require('crypto');

var router = express.Router();

router.get('/reports/dashboard', function (req, res) {
  var db = store.read();
  res.json({
    shop: config.shop,
    summary: reports.getDashboardSummary(db),
    recentAudit: (db.auditLog || []).slice(0, 12)
  });
});

router.get('/reports/gst-reconciliation', function (req, res) {
  var db = store.read();
  res.json(reports.getGstReconciliation(db));
});

// Cart live preview calculation for the POS drawer
router.post('/pricing/preview', function (req, res) {
  var db = store.read();
  var body = req.body || {};
  var rawItems = Array.isArray(body.items) ? body.items : [];
  var resolved = [];

  for (var i = 0; i < rawItems.length; i++) {
    if (!rawItems[i]) continue;
    var p = null;
    for (var j = 0; j < db.products.length; j++) {
      if (db.products[j].id == rawItems[i].id) {
        p = db.products[j];
        break;
      }
    }
    var qty = Number(rawItems[i].qty);
    if (p && Number.isInteger(qty) && qty > 0) {
      resolved.push({
        id: p.id,
        name: p.name,
        hsn: p.hsn,
        price: p.price,
        qty: qty
      });
    }
  }

  var sub = pricing.subtotal(resolved);
  var code = coupons.normalizeCode(body.coupon);
  var couponStatus = coupons.validate(code, sub);
  var totals = pricing.computeTotals(resolved, couponStatus.valid ? code : '');

  res.json({
    totals: totals,
    couponStatus: couponStatus
  });
});

router.get('/admin/export', function (req, res) {
  var adminKey = process.env.ADMIN_KEY;
  var suppliedKey = req.get('x-admin-key');
  if (!adminKey) return res.status(503).send('Admin export is not configured');
  if (!suppliedKey) return res.sendStatus(403);

  var expected = Buffer.from(adminKey);
  var supplied = Buffer.from(suppliedKey);
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    return res.sendStatus(403);
  }
  res.json(store.read());
});

module.exports = router;
