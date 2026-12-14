import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models.js';
import { HttpError } from '../http.js';
import { endSession, isAdmin, startSession, verifyGoogleToken } from '../auth.js';

const publicUser = (u) => ({ name: u.name, email: u.email, picture: u.picture, isAdmin: isAdmin(u) });

const upsertUser = ({ googleId, ...profile }) =>
  User.findOneAndUpdate({ googleId }, { $set: profile }, { upsert: true, returnDocument: 'after' });

export function authRoutes({ devLogin, verifyGoogle = verifyGoogleToken }) {
  const router = Router();

  router.post('/auth/google', async (req, res) => {
    const { credential } = z.object({ credential: z.string().min(1) }).parse(req.body);
    let profile;
    try {
      profile = await verifyGoogle(credential);
    } catch {
      throw new HttpError(401, 'Google sign-in failed. Please try again.');
    }
    if (!profile.email_verified) throw new HttpError(401, 'Your Google email is not verified');
    const user = await upsertUser({
      googleId: profile.sub,
      email: profile.email,
      name: profile.name ?? profile.email,
      picture: profile.picture,
    });
    startSession(res, user);
    res.json({ user: publicUser(user) });
  });

  if (devLogin) {
    router.post('/auth/dev', async (req, res) => {
      const { role } = z.object({ role: z.enum(['customer', 'admin']) }).parse(req.body);
      const user = await upsertUser({ googleId: `dev-${role}`, email: `${role}@dev.local`, name: `Dev ${role}` });
      startSession(res, user);
      res.json({ user: publicUser(user) });
    });
  }

  router.post('/auth/logout', (req, res) => {
    endSession(res);
    res.json({ ok: true });
  });

  router.get('/me', (req, res) => res.json({ user: req.user ? publicUser(req.user) : null }));

  return router;
}
