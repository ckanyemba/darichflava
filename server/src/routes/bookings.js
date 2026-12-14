import { Router } from 'express';
import { z } from 'zod';
import { BOOKING_STATUSES, Booking } from '../models.js';
import { HttpError, objectId, phone, text } from '../http.js';
import { requireAdmin, requireUser } from '../auth.js';

const todayInJoburg = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Johannesburg' });

const bookingInput = z.object({
  contactName: text('Name', 80),
  phone,
  eventType: text('Event type', 60),
  date: z.iso.date({ error: 'Choose a date' }).refine((d) => d > todayInJoburg(), 'Choose a date in the future'),
  guests: z.number({ error: 'Enter the number of guests' }).int().min(1, 'Enter the number of guests').max(10_000),
  location: text('Location', 200),
  details: z.string().trim().max(1000).optional(),
});

const updateInput = z.object({
  status: z.enum(BOOKING_STATUSES),
  quoteCents: z.number().int().min(0).max(100_000_000).optional(),
});

export function bookingRoutes() {
  const router = Router();

  router.post('/', requireUser, async (req, res) => {
    const input = bookingInput.parse(req.body);
    res.status(201).json(await Booking.create({ ...input, user: req.user._id, email: req.user.email }));
  });

  router.get('/mine', requireUser, async (req, res) => {
    res.json({ bookings: await Booking.find({ user: req.user._id }).sort({ date: -1 }).limit(50) });
  });

  router.get('/', requireAdmin, async (req, res) => {
    res.json({ bookings: await Booking.find().sort({ date: -1 }).limit(200) });
  });

  router.patch('/:id', requireAdmin, async (req, res) => {
    const id = objectId.parse(req.params.id);
    const booking = await Booking.findByIdAndUpdate(id, updateInput.parse(req.body), { returnDocument: 'after' });
    if (!booking) throw new HttpError(404, 'Booking not found');
    res.json(booking);
  });

  return router;
}
