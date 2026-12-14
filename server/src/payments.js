// Moves orders through payment. Yoco is always asked for the truth; redirects are never trusted.
//
// paymentStatus: pending > paid > refund_due > refund_pending > refunded
//                pending > unpaid (the checkout expired or was cancelled)
import { Order } from './models.js';
import { HttpError } from './http.js';

const CHECKOUT_MINUTES = 35; // Yoco allows 30 minutes or more
const update = (filter, values) => Order.findOneAndUpdate(filter, values, { returnDocument: 'after' });

export function createPayments(yoco) {
  async function start(order) {
    const site = process.env.SITE_URL.replace(/\/$/, '');
    try {
      const checkout = await yoco.createCheckout({
        amount: order.totalCents,
        currency: 'ZAR',
        successUrl: `${site}/orders?placed=${order.id}`,
        cancelUrl: `${site}/checkout?payment=cancelled`,
        failureUrl: `${site}/checkout?payment=failed`,
        externalId: order.id,
        metadata: { orderCode: order.code },
        expiresAt: new Date(Date.now() + CHECKOUT_MINUTES * 60_000).toISOString(),
      }, `order-${order.id}`);
      return await update({ _id: order._id }, { checkoutId: checkout.id, payUrl: checkout.redirectUrl });
    } catch (e) {
      console.error(e);
      await Order.deleteOne({ _id: order._id }); // nobody has seen the payment page, so nothing can be paid
      throw new HttpError(502, 'We could not open the payment page. You have not been charged. Please try again.');
    }
  }

  // Brings an unpaid order in line with Yoco. Safe to run any number of times.
  async function settle(order) {
    if (order.status !== 'awaiting_payment' || !order.checkoutId) return order;
    const checkout = await yoco.getCheckout(order.checkoutId);
    const waiting = { _id: order._id, status: 'awaiting_payment' };
    let changed;
    if (checkout.status === 'completed') {
      if (checkout.amount !== order.totalCents) throw new Error(`Order ${order.code}: paid amount does not match`);
      changed = await update(waiting, { status: 'received', paymentStatus: 'paid', paidAt: new Date(), $unset: { payUrl: 1 } });
    } else if (checkout.status === 'expired') {
      changed = await update(waiting, { status: 'cancelled', paymentStatus: 'unpaid', $unset: { payUrl: 1 } });
    } else {
      return order;
    }
    return changed ?? Order.findById(order._id);
  }

  // Closes the payment page first, so a cancelled order can never be paid afterwards.
  async function cancelUnpaid(order) {
    try {
      if (order.checkoutId) await yoco.expireCheckout(order.checkoutId);
    } catch (e) {
      if (e.yocoStatus !== 409) throw e;
    }
    const settled = await settle(order);
    if (settled.status !== 'cancelled') {
      throw new HttpError(409, 'A payment is already going through for this order. Please refresh in a moment.');
    }
    return settled;
  }

  async function refund(order) {
    if (order.paymentStatus !== 'refund_due') return order;
    const attempt = order.refundAttempt ?? 0;
    const due = { _id: order._id, paymentStatus: 'refund_due', refundAttempt: attempt };
    try {
      const result = await yoco.refund(order.checkoutId, `refund-${order.id}-${attempt}`);
      await update(due, { paymentStatus: result.status === 'succeeded' ? 'refunded' : 'refund_pending' });
    } catch (e) {
      console.error(e);
      // Yoco replays its answer for a repeated key, so a firm "no" needs a new key next time.
      // After a timeout, server error or 409 the same key is kept, so a retry cannot refund twice.
      if (e.yocoStatus >= 400 && e.yocoStatus < 500 && e.yocoStatus !== 409) {
        await update(due, { $inc: { refundAttempt: 1 } });
      }
    }
    return Order.findById(order._id);
  }

  async function handleEvent({ type, payload }) {
    const checkoutId = type === 'checkout.expired' ? payload?.id : payload?.metadata?.checkoutId;
    if (typeof checkoutId !== 'string') return;
    const order = await Order.findOne({ checkoutId });
    if (!order) return;

    if (type === 'payment.succeeded' || type === 'checkout.expired') {
      const settled = await settle(order);
      // Failing here makes Yoco send the event again later.
      if (settled.status === 'awaiting_payment') throw new Error(`Order ${order.code}: checkout is not final yet`);
    } else if (type === 'refund.succeeded' || type === 'refund.failed') {
      const open = { _id: order._id, paymentStatus: { $in: ['refund_due', 'refund_pending'] } };
      await update(open, type === 'refund.succeeded'
        ? { paymentStatus: 'refunded' }
        : { paymentStatus: 'refund_due', $inc: { refundAttempt: 1 } });
    }
  }

  return { start, settle, cancelUnpaid, refund, handleEvent };
}
