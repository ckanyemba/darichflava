// Usage: npm run yoco:webhook -- https://your-server.vercel.app
import { createYoco } from '../src/yoco.js';

const url = process.argv[2];
if (!process.env.YOCO_SECRET_KEY || !url?.startsWith('https://')) {
  console.error('Set YOCO_SECRET_KEY in .env, then run: npm run yoco:webhook -- https://your-server.vercel.app');
  process.exit(1);
}
const hook = await createYoco(process.env.YOCO_SECRET_KEY).registerWebhook({
  name: 'darichflava-orders',
  url: new URL('/api/yoco/webhook', url).href,
  events: ['payment.succeeded', 'refund.succeeded', 'refund.failed', 'checkout.expired'],
});
console.log(`Registered ${hook.url} (${hook.mode} mode).`);
console.log('Yoco shows this secret only once. Save it in Vercel as YOCO_WEBHOOK_SECRET:');
console.log(hook.secret);
