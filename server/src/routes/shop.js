import { Router } from 'express';
import { z } from 'zod';
import { CATEGORIES, DELIVERY_AREA, MenuItem, Stop, getSettings, saveSettings } from '../models.js';
import { HttpError, objectId, text } from '../http.js';
import { isAdmin, requireAdmin } from '../auth.js';

const cents = z.number({ error: 'Enter an amount' }).int().min(0).max(10_000_000);

const menuInput = z.object({
  name: text('Name', 80),
  description: z.string().trim().max(300).default(''),
  priceCents: cents,
  category: z.enum(CATEGORIES),
  available: z.boolean().default(true),
});

const stopInput = z.object({
  title: text('Title', 100),
  location: text('Location', 200),
  startsAt: z.iso.datetime({ offset: true, error: 'Choose a start time' }),
  endsAt: z.iso.datetime({ offset: true, error: 'Choose an end time' }),
}).refine((s) => new Date(s.endsAt) > new Date(s.startsAt), 'The end time must be after the start time');

const settingsInput = z.object({ acceptingOrders: z.boolean(), deliveryFeeCents: cents }).partial();

export function shopRoutes({ devLogin }) {
  const router = Router();

  router.get('/config', async (req, res) => {
    res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || null, devLogin, deliveryArea: DELIVERY_AREA, ...(await getSettings()) });
  });
  router.patch('/settings', requireAdmin, async (req, res) => {
    res.json(await saveSettings(settingsInput.parse(req.body)));
  });

  router.get('/menu', async (req, res) => {
    const all = req.user && isAdmin(req.user);
    const items = await MenuItem.find(all ? {} : { available: true }).sort({ createdAt: 1, _id: 1 });
    res.json({ items });
  });
  router.get('/stops', async (req, res) => {
    res.json({ stops: await Stop.find({ endsAt: { $gt: new Date() } }).sort({ startsAt: 1 }).limit(50) });
  });

  for (const [path, Model, input] of [['/menu', MenuItem, menuInput], ['/stops', Stop, stopInput]]) {
    router.post(path, requireAdmin, async (req, res) => {
      res.status(201).json(await Model.create(input.parse(req.body)));
    });
    router.put(`${path}/:id`, requireAdmin, async (req, res) => {
      const doc = await Model.findByIdAndUpdate(objectId.parse(req.params.id), input.parse(req.body), { returnDocument: 'after' });
      if (!doc) throw new HttpError(404, 'Not found');
      res.json(doc);
    });
    router.delete(`${path}/:id`, requireAdmin, async (req, res) => {
      await Model.findByIdAndDelete(objectId.parse(req.params.id));
      res.json({ ok: true });
    });
  }

  return router;
}
