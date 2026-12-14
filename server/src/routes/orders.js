import { Router } from 'express';
import { z } from 'zod';
import { MenuItem, NEXT_STATUS, Order, getSettings } from '../models.js';
import { HttpError, objectId, phone, text } from '../http.js';
import { requireAdmin, requireUser } from '../auth.js';

const CLOSED = ['completed', 'cancelled'];

const orderInput = z.object({
  customerName: text('Name', 80),
  phone,
  fulfilment: z.enum(['pickup', 'delivery']),
  address: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
  items: z.array(z.object({ menuItem: objectId, qty: z.number().int().min(1).max(50) }))
    .min(1, 'Your order is empty').max(50),
}).refine((o) => o.fulfilment === 'pickup' || o.address, { message: 'Delivery address is required', path: ['address'] });

export function orderRoutes() {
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
    const order = await Order.create({
      ...input,
      address: isDelivery ? input.address : undefined,
      items,
      user: req.user._id,
      subtotalCents,
      deliveryFeeCents,
      totalCents: subtotalCents + deliveryFeeCents,
    });
    res.status(201).json(order);
  });

  router.get('/mine', requireUser, async (req, res) => {
    res.json({ orders: await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50) });
  });

  router.get('/', requireAdmin, async (req, res) => {
    const open = await Order.find({ status: { $nin: CLOSED } }).sort({ createdAt: 1 });
    const closed = await Order.find({ status: { $in: CLOSED } }).sort({ updatedAt: -1 }).limit(30);
    res.json({ orders: [...open, ...closed] });
  });

  // Filtering on the expected current status makes each move safe against double clicks.
  const move = async (filter, status) => {
    const order = await Order.findOneAndUpdate(filter, { status }, { returnDocument: 'after' });
    if (!order) throw new HttpError(409, 'This order has already changed. Please refresh.');
    return order;
  };

  router.post('/:id/cancel', requireUser, async (req, res) => {
    const _id = objectId.parse(req.params.id);
    res.json(await move({ _id, user: req.user._id, status: 'received' }, 'cancelled'));
  });

  router.patch('/:id/status', requireAdmin, async (req, res) => {
    const _id = objectId.parse(req.params.id);
    const { status } = z.object({ status: z.string() }).parse(req.body);
    const order = await Order.findById(_id);
    if (!order) throw new HttpError(404, 'Order not found');
    const allowed = NEXT_STATUS[order.fulfilment][order.status] === status
      || (status === 'cancelled' && !CLOSED.includes(order.status));
    if (!allowed) throw new HttpError(409, `An order that is "${order.status}" cannot move to "${status}"`);
    res.json(await move({ _id, status: order.status }, status));
  });

  return router;
}
