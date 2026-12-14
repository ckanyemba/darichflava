import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { ZodError } from 'zod';
import { connect } from './db.js';
import { HttpError } from './http.js';
import { loadUser } from './auth.js';
import { authRoutes } from './routes/auth.js';
import { shopRoutes } from './routes/shop.js';
import { orderRoutes } from './routes/orders.js';
import { bookingRoutes } from './routes/bookings.js';

// devLogin skips Google and must only ever be switched on by dev/server.js.
export function createApp({ devLogin = false, verifyGoogle } = {}) {
  const app = express();
  app.use(helmet());
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.use(async (req, res, next) => {
    await connect();
    next();
  });
  app.use(loadUser);

  app.use('/api', authRoutes({ devLogin, verifyGoogle }));
  app.use('/api', shopRoutes({ devLogin }));
  app.use('/api/orders', orderRoutes());
  app.use('/api/bookings', bookingRoutes());

  app.use((req, res) => res.status(404).json({ error: 'Not found' }));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      return res.status(400).json({ error: issue.message, field: issue.path.join('.') });
    }
    if (err instanceof HttpError || err.expose) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  });

  return app;
}
