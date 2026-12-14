// Local development server. Never deployed: Vercel uses src/index.js.
import { randomBytes } from 'node:crypto';
import { connect } from '../src/db.js';
import { createApp } from '../src/createApp.js';

process.env.JWT_SECRET ||= randomBytes(32).toString('hex');
process.env.SITE_URL ||= 'http://localhost:3100';

// Dev login lets anyone in as admin, so it only exists with the throwaway database.
const useMemory = !process.env.MONGODB_URI;
if (useMemory) {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  process.env.MONGODB_URI = (await MongoMemoryServer.create()).getUri();
  process.env.ADMIN_EMAILS = [process.env.ADMIN_EMAILS, 'admin@dev.local'].filter(Boolean).join(',');
  console.log('Using an in-memory database: data is lost when this stops');
}
await connect();
if (useMemory) {
  const { seedMenu, seedStops } = await import('./sample.js');
  await seedMenu();
  await seedStops();
}

let yoco;
if (!process.env.YOCO_SECRET_KEY) {
  if (!useMemory) throw new Error('Set YOCO_SECRET_KEY (a sk_test_ key is fine) when using a real database');
  yoco = (await import('./fakeYoco.js')).createFakeYoco();
  console.log('No YOCO_SECRET_KEY: payments are simulated and always succeed');
}

const port = process.env.PORT || 4100;
createApp({ devLogin: useMemory, yoco }).listen(port, '127.0.0.1', () => console.log(`API on http://127.0.0.1:${port}`));
