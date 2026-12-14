import { z } from 'zod';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

// Accepts 082 123 4567 and +27 82 123 4567 style numbers.
export const phone = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^(0\d{9}|\+\d{10,14})$/, 'Enter a valid phone number, e.g. 082 123 4567'));

export const text = (label, max) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max, `${label} is too long`);
