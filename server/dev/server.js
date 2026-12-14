// Local development server. Never deployed: Vercel uses src/index.js.
import { randomBytes } from 'node:crypto';
import { connect } from '../src/db.js';
import { createApp } from '../src/createApp.js';

process.env.JWT_SECRET ||= randomBytes(32).toString('hex');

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

const port = process.env.PORT || 4100;
createApp({ devLogin: useMemory }).listen(port, '127.0.0.1', () => console.log(`API on http://127.0.0.1:${port}`));
