import { createHmac } from 'node:crypto';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/createApp.js';
import { connect } from '../src/db.js';
import { MenuItem, Order, User } from '../src/models.js';

process.env.JWT_SECRET = 'test-secret';
process.env.ADMIN_EMAILS = 'boss@example.com';
process.env.SITE_URL = 'https://site.test';
process.env.YOCO_WEBHOOK_SECRET = `whsec_${Buffer.from('hook-key').toString('base64')}`;

const yocoError = (yocoStatus) => Object.assign(new Error('yoco'), { yocoStatus });
const yoco = {
  checkouts: new Map(), refunds: [], down: false, refundResult: 'succeeded',
  async createCheckout(body, key) {
    if (this.down) throw yocoError(0);
    const checkout = { id: `co-${key}`, ...body, status: 'created' };
    this.checkouts.set(checkout.id, checkout);
    return { ...checkout, redirectUrl: `https://pay.test/${checkout.id}` };
  },
  async getCheckout(id) { return this.checkouts.get(id); },
  async expireCheckout(id) {
    const c = this.checkouts.get(id);
    if (c.status !== 'created') throw yocoError(409);
    c.status = 'expired';
  },
  async refund(id, key) {
    this.refunds.push(key);
    if (typeof this.refundResult === 'number') throw yocoError(this.refundResult);
    return { status: this.refundResult };
  },
};
const hook = (type, payload, { at = Date.now() / 1000, secret = 'hook-key' } = {}) => {
  const body = JSON.stringify({ id: 'evt', type, payload });
  const timestamp = String(Math.floor(at));
  const sig = createHmac('sha256', secret).update(`evt.${timestamp}.${body}`).digest('base64');
  return request(app).post('/api/yoco/webhook').set('Content-Type', 'application/json')
    .set({ 'webhook-id': 'evt', 'webhook-timestamp': timestamp, 'webhook-signature': `v1,bad v1,${sig}` }).send(body);
};
const placePaid = async (over) => {
  const { body } = await thandi.post('/api/orders').send(order(over)).expect(201);
  yoco.checkouts.get(body.checkoutId).status = 'completed';
  await hook('payment.succeeded', { metadata: { checkoutId: body.checkoutId } }).expect(200);
  return body;
};

const people = {
  boss: { sub: '1', email: 'Boss@example.com', email_verified: true, name: 'Boss' },
  thandi: { sub: '2', email: 'thandi@example.com', email_verified: true, name: 'Thandi' },
  sipho: { sub: '3', email: 'sipho@example.com', email_verified: true, name: 'Sipho' },
  fake: { sub: '4', email: 'boss@example.com', email_verified: false, name: 'Fake' },
};
const app = createApp({
  yoco,
  verifyGoogle: async (t) => { if (!people[t]) throw new Error('bad token'); return people[t]; },
});

let mongo, boss, thandi, sipho, kota, soldOut;
const login = async (who) => {
  const agent = request.agent(app);
  await agent.post('/api/auth/google').send({ credential: who }).expect(200);
  return agent;
};
const order = (over = {}) => ({
  customerName: 'Thandi', phone: '082 123 4567', fulfilment: 'pickup', items: [{ menuItem: kota.id, qty: 2 }], ...over,
});

before(async () => {
  mongo = await MongoMemoryServer.create();
  await connect(mongo.getUri());
  await User.init();
  [boss, thandi, sipho] = [await login('boss'), await login('thandi'), await login('sipho')];
  kota = await MenuItem.create({ name: 'Kota', priceCents: 6500, category: 'Mains' });
  soldOut = await MenuItem.create({ name: 'Wors', priceCents: 5000, category: 'Mains', available: false });
});
after(async () => { await mongoose.disconnect(); await mongo?.stop(); });

test('rejects bad and unverified Google logins; dev login is off by default', async () => {
  await request(app).post('/api/auth/google').send({ credential: 'nope' }).expect(401);
  await request(app).post('/api/auth/google').send({ credential: 'fake' }).expect(401);
  await request(app).post('/api/auth/dev').send({ role: 'admin' }).expect(404);
});

test('session identifies the user, and logout ends it', async () => {
  const agent = await login('thandi');
  assert.equal((await agent.get('/api/me')).body.user.isAdmin, false);
  assert.equal((await boss.get('/api/me')).body.user.isAdmin, true);
  await agent.post('/api/auth/logout').expect(200);
  assert.equal((await agent.get('/api/me')).body.user, null);
});

test('admin routes are closed to guests and customers', async () => {
  const calls = [['get', '/api/orders'], ['get', '/api/bookings'], ['post', '/api/menu'], ['post', '/api/stops'],
    ['patch', '/api/settings'], ['put', `/api/menu/${kota.id}`], ['delete', `/api/menu/${kota.id}`],
    ['patch', `/api/orders/${kota.id}/status`], ['patch', `/api/bookings/${kota.id}`]];
  for (const [method, path] of calls) {
    await request(app)[method](path).send({}).expect(401);
    await thandi[method](path).send({}).expect(403);
  }
});

test('customers only see available items', async () => {
  const { body } = await request(app).get('/api/menu').expect(200);
  assert.deepEqual(body.items.map((i) => i.name), ['Kota']);
  assert.equal((await boss.get('/api/menu')).body.items.length, 2);
});

test('order totals come from the database', async () => {
  const items = [{ menuItem: kota.id, qty: 2, priceCents: 1 }];
  const { body } = await thandi.post('/api/orders')
    .send(order({ items, fulfilment: 'delivery', address: '1 Main St', deliveryArea: 'Johannesburg CBD', totalCents: 1 })).expect(201);
  assert.equal(body.subtotalCents, 13000);
  assert.equal(body.totalCents, 16500);
  const pickup = await thandi.post('/api/orders').send(order()).expect(201);
  assert.equal(pickup.body.totalCents, 13000);
});

test('rejects invalid orders', async () => {
  const bad = (over, code) => thandi.post('/api/orders').send(order(over)).expect(code);
  await request(app).post('/api/orders').send(order()).expect(401);
  await bad({ fulfilment: 'delivery' }, 400);
  await bad({ fulfilment: 'delivery', address: '1 Main St' }, 400);
  await bad({ fulfilment: 'delivery', address: '1 Rivonia Rd', deliveryArea: 'Sandton' }, 400);
  await bad({ phone: '123' }, 400);
  await bad({ items: [] }, 400);
  await bad({ items: [{ menuItem: { $ne: null }, qty: 1 }] }, 400);
  await bad({ items: [{ menuItem: soldOut.id, qty: 1 }] }, 409);
});

test('closing the kitchen stops orders', async () => {
  await boss.patch('/api/settings').send({ acceptingOrders: false }).expect(200);
  await thandi.post('/api/orders').send(order()).expect(409);
  await boss.patch('/api/settings').send({ acceptingOrders: true }).expect(200);
});

test('orders follow their status steps and stay private to the customer', async () => {
  const o = await placePaid();
  const set = (status) => boss.patch(`/api/orders/${o.id}/status`).send({ status });
  assert.equal((await sipho.get('/api/orders/mine')).body.orders.length, 0);
  await sipho.post(`/api/orders/${o.id}/cancel`).expect(404);
  await set('completed').expect(409);
  await set('preparing').expect(200);
  await thandi.post(`/api/orders/${o.id}/cancel`).expect(409);
  await set('on_the_way').expect(409);
  await set('ready').expect(200);
  await set('completed').expect(200);
  await set('cancelled').expect(409);
});

test('event bookings can be requested, quoted and seen by their owner', async () => {
  const booking = { contactName: 'Thandi', phone: '+27821234567', eventType: 'Wedding', date: '2099-01-01', guests: 80, location: 'Soweto' };
  await thandi.post('/api/bookings').send({ ...booking, date: '2020-01-01' }).expect(400);
  const { body } = await thandi.post('/api/bookings').send(booking).expect(201);
  await boss.patch(`/api/bookings/${body.id}`).send({ status: 'quoted', quoteCents: 1200000 }).expect(200);
  const mine = (await thandi.get('/api/bookings/mine')).body.bookings;
  assert.equal(mine[0].quoteCents, 1200000);
  assert.equal((await sipho.get('/api/bookings/mine')).body.bookings.length, 0);
});

test('truck stops: past ones are hidden, end must follow start', async () => {
  const stop = { title: 'Market', location: 'Maboneng', startsAt: '2099-01-01T10:00:00+02:00', endsAt: '2099-01-01T12:00:00+02:00' };
  await boss.post('/api/stops').send({ ...stop, endsAt: stop.startsAt }).expect(400);
  await boss.post('/api/stops').send(stop).expect(201);
  await boss.post('/api/stops').send({ ...stop, startsAt: '2020-01-01T10:00:00+02:00', endsAt: '2020-01-01T12:00:00+02:00' }).expect(201);
  assert.equal((await request(app).get('/api/stops')).body.stops.length, 1);
});

const find = (id) => Order.findById(id).lean();
const kitchenIds = async () => (await boss.get('/api/orders')).body.orders.map((o) => o.id);

test('the kitchen only sees an order once Yoco confirms payment', async () => {
  const { body: o } = await thandi.post('/api/orders').send(order()).expect(201);
  assert.equal(o.status, 'awaiting_payment');
  assert.equal(o.payUrl, `https://pay.test/${o.checkoutId}`);
  const checkout = yoco.checkouts.get(o.checkoutId);
  assert.equal(checkout.amount, 13000);
  assert.equal(checkout.successUrl, `https://site.test/orders?placed=${o.id}`);
  assert.ok(!(await kitchenIds()).includes(o.id));
  await boss.patch(`/api/orders/${o.id}/status`).send({ status: 'preparing' }).expect(409);

  // A signed event is not enough on its own: the checkout itself must say it is paid.
  const paid = { metadata: { checkoutId: o.checkoutId } };
  await hook('payment.succeeded', paid).expect(500);
  assert.equal((await find(o.id)).status, 'awaiting_payment');

  checkout.status = 'completed';
  await hook('payment.succeeded', paid).expect(200);
  await hook('payment.succeeded', paid).expect(200);
  assert.ok((await kitchenIds()).includes(o.id));
});

test('webhooks with a bad signature or old timestamp are refused', async () => {
  await hook('payment.succeeded', {}, { secret: 'wrong' }).expect(403);
  await hook('payment.succeeded', {}, { at: Date.now() / 1000 - 600 }).expect(403);
  await request(app).post('/api/yoco/webhook').send({ type: 'payment.succeeded' }).expect(403);
  await hook('payment.succeeded', { metadata: { checkoutId: 'someone-else' } }).expect(200);
});

test('opening My orders picks up a payment when the webhook is late', async () => {
  const { body: o } = await thandi.post('/api/orders').send(order()).expect(201);
  yoco.checkouts.get(o.checkoutId).status = 'completed';
  const mine = (await thandi.get('/api/orders/mine')).body.orders.find((x) => x.id === o.id);
  assert.equal(mine.status, 'received');
  assert.equal(mine.paymentStatus, 'paid');
});

test('a paid amount that differs from the total is not accepted', async () => {
  const { body: o } = await thandi.post('/api/orders').send(order()).expect(201);
  Object.assign(yoco.checkouts.get(o.checkoutId), { status: 'completed', amount: 100 });
  await hook('payment.succeeded', { metadata: { checkoutId: o.checkoutId } }).expect(500);
  assert.equal((await find(o.id)).status, 'awaiting_payment');
});

test('no order is left behind when Yoco is down', async () => {
  const before = await Order.countDocuments();
  yoco.down = true;
  await thandi.post('/api/orders').send(order()).expect(502);
  yoco.down = false;
  assert.equal(await Order.countDocuments(), before);
});

test('cancelling before payment closes the checkout, unless payment is under way', async () => {
  const { body: a } = await thandi.post('/api/orders').send(order()).expect(201);
  await thandi.post(`/api/orders/${a.id}/cancel`).expect(200);
  assert.equal(yoco.checkouts.get(a.checkoutId).status, 'expired');
  assert.equal((await find(a.id)).paymentStatus, 'unpaid');
  assert.ok(!(await kitchenIds()).includes(a.id));

  const { body: b } = await thandi.post('/api/orders').send(order()).expect(201);
  yoco.checkouts.get(b.checkoutId).status = 'processing';
  await thandi.post(`/api/orders/${b.id}/cancel`).expect(409);
  assert.equal((await find(b.id)).status, 'awaiting_payment');
});

test('cancelling a paid order refunds it exactly once', async () => {
  const o = await placePaid();
  yoco.refunds = [];
  await thandi.post(`/api/orders/${o.id}/cancel`).expect(200);
  await thandi.post(`/api/orders/${o.id}/cancel`).expect(409);
  await boss.post(`/api/orders/${o.id}/refund`).expect(200);
  assert.equal((await find(o.id)).paymentStatus, 'refunded');
  assert.equal(yoco.refunds.length, 1);
});

test('failed refunds stay visible to the kitchen and can be retried', async () => {
  const o = await placePaid();
  yoco.refunds = [];
  yoco.refundResult = 0; // timed out: may have gone through, so the key must not change
  await boss.patch(`/api/orders/${o.id}/status`).send({ status: 'cancelled' }).expect(200);
  assert.ok((await kitchenIds()).includes(o.id));
  yoco.refundResult = 400;
  await boss.post(`/api/orders/${o.id}/refund`).expect(502);
  yoco.refundResult = 'pending';
  await boss.post(`/api/orders/${o.id}/refund`).expect(200);
  assert.deepEqual(yoco.refunds, [0, 0, 1].map((n) => `refund-${o.id}-${n}`));

  const refunded = { metadata: { checkoutId: o.checkoutId } };
  await hook('refund.failed', refunded).expect(200);
  assert.equal((await find(o.id)).paymentStatus, 'refund_due');
  await hook('refund.succeeded', refunded).expect(200);
  assert.equal((await find(o.id)).paymentStatus, 'refunded');
  yoco.refundResult = 'succeeded';
});
