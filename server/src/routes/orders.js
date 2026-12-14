import { Router } from 'express';
import { z } from 'zod';
import { DELIVERY_AREA, MenuItem, NEXT_STATUS, Order, getSettings } from '../models.js';
import { HttpError, objectId, phone, text } from '../http.js';
import { requireAdmin, requireUser } from '../auth.js';

const CLOSED = ['completed', 'cancelled'];
const MIN_PAYMENT_CENTS = 200; // Yoco does not accept less than R2

const orderInput = z.object({
  customerName: text('Name', 80),
  phone,
  fulfilment: z.enum(['pickup', 'delivery']),
  address: z.string().trim().max(300).optional(),
  deliveryArea: z.string().optional(),
  notes: z.string().trim().max(500).optional(),
  items: z.array(z.object({ menuItem: objectId, qty: z.number().int().min(1).max(50) }))
    .min(1, 'Your order is empty').max(50),
})
  .refine((o) => o.fulfilment === 'pickup' || o.address, { message: 'Delivery address is required', path: ['address'] })
  .refine((o) => o.fulfilment === 'pickup' || o.deliveryArea === DELIVERY_AREA, {
    message: `We only deliver in the ${DELIVERY_AREA}. Please choose pick up instead.`, path: ['deliveryArea'],
  });

export function orderRoutes(payments) {
  const router = Router();

  router.post('/', requireUser, async (req, res) => {
    const input = orderInput.parse(req.body);
    const settings = await getSettings();
    if (!settings.acceptingOrders) throw new HttpError(409, 'The kitchen is not taking orders right now');

    // Prices always come from the database, never from the browser.
    const menu = await MenuItem.find({ _id: { $in: input.items.map((i) => i.menuItem) }, available: true });
    const byId = new Map(menu.map((m) => [m.id, m]));
    const items = input.items.map(({ menuItem, qty }) => {
      const found = byId.get(menuItem.toLowerCase());
      if (!found) throw new HttpError(409, 'Something in your order just sold out. Please check your cart.');
      return { menuItem: found._id, name: found.name, priceCents: found.priceCents, qty };
    });

    const subtotalCents = items.reduce((sum, i) => sum + i.priceCents * i.qty, 0);
    const isDelivery = input.fulfilment === 'delivery';
    const deliveryFeeCents = isDelivery ? settings.deliveryFeeCents : 0;
    const totalCents = subtotalCents + deliveryFeeCents;
    if (totalCents < MIN_PAYMENT_CENTS) throw new HttpError(400, 'Card payments start at R2. Please add something to your order.');

    const order = await Order.create({
      ...input,
      address: isDelivery ? input.address : undefined,
      deliveryArea: isDelivery ? DELIVERY_AREA : undefined,
      items,
      user: req.user._id,
      subtotalCents,
      deliveryFeeCents,
      totalCents,
    });
    res.status(201).json(await payments.start(order));
  });

  router.get('/mine', requireUser, async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    // Checking here means a paid order shows up even if Yoco's webhook is late.
    res.json({
      orders: await Promise.all(orders.map((o) => payments.settle(o).catch((e) => { console.error(e); return o; }))),
    });
  });

  // The kitchen never sees orders that were not paid for.
  router.get('/', requireAdmin, async (req, res) => {
    const open = await Order.find({
      $or: [{ status: { $nin: [...CLOSED, 'awaiting_payment'] } }, { paymentStatus: 'refund_due' }],
    }).sort({ createdAt: 1 });
    const closed = await Order.find({ status: { $in: CLOSED }, paymentStatus: { $nin: ['unpaid', 'refund_due'] } })
      .sort({ updatedAt: -1 }).limit(30);
    res.json({ orders: [...open, ...closed] });
  });

  // Filtering on the expected current status makes each move safe against double clicks.
  const move = async (order, status) => {
    const values = { status };
    if (status === 'cancelled' && order.paymentStatus === 'paid') values.paymentStatus = 'refund_due';
    const moved = await Order.findOneAndUpdate({ _id: order._id, status: order.status }, values, { returnDocument: 'after' });
    if (!moved) throw new HttpError(409, 'This order has already changed. Please refresh.');
    return payments.refund(moved);
  };

  router.post('/:id/cancel', requireUser, async (req, res) => {
    const order = await Order.findOne({ _id: objectId.parse(req.params.id), user: req.user._id });
    if (!order) throw new HttpError(404, 'Order not found');
    if (order.status === 'awaiting_payment') return res.json(await payments.cancelUnpaid(order));
    if (order.status !== 'received') throw new HttpError(409, 'This order can no longer be cancelled. Please phone us.');
    res.json(await move(order, 'cancelled'));
  });

  router.patch('/:id/status', requireAdmin, async (req, res) => {
    const { status } = z.object({ status: z.string() }).parse(req.body);
    const order = await Order.findById(objectId.parse(req.params.id));
    if (!order) throw new HttpError(404, 'Order not found');
    const allowed = NEXT_STATUS[order.fulfilment][order.status] === status
      || (status === 'cancelled' && ![...CLOSED, 'awaiting_payment'].includes(order.status));
    if (!allowed) throw new HttpError(409, `An order that is "${order.status}" cannot move to "${status}"`);
    res.json(await move(order, status));
  });

  router.post('/:id/refund', requireAdmin, async (req, res) => {
    const order = await Order.findById(objectId.parse(req.params.id));
    if (!order) throw new HttpError(404, 'Order not found');
    const result = await payments.refund(order);
    if (result.paymentStatus === 'refund_due') {
      throw new HttpError(502, 'Yoco did not accept the refund. Try again, or refund it in the Yoco app.');
    }
    res.json(result);
  });

  return router;
}
