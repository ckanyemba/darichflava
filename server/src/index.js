// Vercel entry point: Vercel serves the default-exported Express app.
// The direct express import is what Vercel looks for when detecting the framework.
import express from 'express';
import { createApp } from './createApp.js';

for (const name of ['MONGODB_URI', 'GOOGLE_CLIENT_ID', 'JWT_SECRET', 'SITE_URL', 'YOCO_SECRET_KEY', 'YOCO_WEBHOOK_SECRET']) {
  if (!process.env[name]) throw new Error(`Missing environment variable ${name}`);
}

const app = express();
app.disable('x-powered-by');
app.use(createApp());

export default app;
