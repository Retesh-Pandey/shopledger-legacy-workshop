const { test } = require('node:test');
const assert = require('node:assert/strict');

const pricing = require('../lib/pricing');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

function billedOrder(items, coupon = '') {
  const totals = pricing.computeTotals(items, coupon);

  return {
    id: 9001,
    date: '01/01/2026',
    customer: 'In-memory characterization customer',
    paymentMode: 'cash',
    status: 'completed',
    items,
    coupon,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total
  };
}

test('invoice uses the same HSN GST slab and total as order pricing', () => {
  const order = billedOrder([
    { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, qty: 1 }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(order.tax, 5);
  assert.equal(order.total, 105);
  assert.equal(invoiceFigures.tax, 5);
  assert.equal(invoiceFigures.total, 105);
  assert.equal(invoiceFigures.rows[0].gstPercent, 5);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});

test('invoice applies a flat coupon before calculating GST, matching the billed order', () => {
  const order = billedOrder([
    { id: 2, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 500, qty: 1 }
  ], 'FLAT50');

  const invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.equal(order.subtotal, 500);
  assert.equal(order.discount, 50);
  assert.equal(order.tax, 81);
  assert.equal(order.total, 531);
  assert.equal(invoiceFigures.discount, 50);
  assert.equal(invoiceFigures.tax, 81);
  assert.equal(invoiceFigures.total, 531);
});

test('invoice uses the billed percentage coupon and keeps tax and discount breakdowns aligned', () => {
  const order = billedOrder([
    { id: 3, sku: 'TEA-2', name: 'Tea', hsn: '0902', price: 500, qty: 1 }
  ], 'SAVE10');

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const reconciliation = reports.getGstReconciliation({ orders: [order] });

  assert.equal(order.discount, 50);
  assert.equal(order.tax, 81);
  assert.equal(order.total, 531);
  assert.equal(invoiceFigures.discount, 50);
  assert.equal(invoiceFigures.tax, 81);
  assert.equal(invoiceFigures.total, 531);
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});
