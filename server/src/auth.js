import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { User } from './models.js';
import { HttpError } from './http.js';

const COOKIE = 'drf_session';
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});

export function startSession(res, user) {
  const token = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: WEEK_MS });
}

export function endSession(res) {
  res.clearCookie(COOKIE, cookieOptions());
}

export function isAdmin(user) {
  const admins = (process.env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(user.email.toLowerCase());
}

export async function loadUser(req, res, next) {
  const token = req.cookies[COOKIE];
  if (token) {
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch {
      endSession(res);
    }
    if (payload) req.user = await User.findById(payload.sub);
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in first');
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in first');
  if (!isAdmin(req.user)) throw new HttpError(403, 'Only the kitchen can do that');
  next();
}

const google = new OAuth2Client();
export async function verifyGoogleToken(idToken) {
  const ticket = await google.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
  return ticket.getPayload();
}
