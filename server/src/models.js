import { randomInt } from 'node:crypto';
import mongoose from 'mongoose';

const { Schema, model } = mongoose;

// All money is stored in cents (ZAR) to avoid rounding errors.
const opts = {
  timestamps: true,
  toJSON: {
    versionKey: false,
    transform: (_doc, ret) => {
      if (ret._id) ret.id = String(ret._id);
      delete ret._id;
    },
  },
};
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });

export const User = model('User', new Schema({
  googleId: { type: String, required: true, unique: true },
  email: { type: String, required: true },
  name: String,
  picture: String,
}, opts));

export const CATEGORIES = ['Mains', 'Sides', 'Drinks'];
export const MenuItem = model('MenuItem', new Schema({
  name: { type: String, required: true },
  description: { type: String, default: '' },
  priceCents: { type: Number, required: true, min: 0 },
  category: { type: String, enum: CATEGORIES, required: true },
  available: { type: Boolean, default: true },
}, opts));

// Where the truck will be trading.
export const Stop = model('Stop', new Schema({
  title: { type: String, required: true },
  location: { type: String, required: true },
  startsAt: { type: Date, required: true },
  endsAt: { type: Date, required: true, index: true },
}, opts));

const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const orderCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');

// The only place we deliver to.
export const DELIVERY_AREA = 'Johannesburg CBD';

// The status each order moves to next.
export const NEXT_STATUS = {
  pickup: { received: 'preparing', preparing: 'ready', ready: 'completed' },
  delivery: { received: 'preparing', preparing: 'on_the_way', on_the_way: 'completed' },
};
export const ORDER_STATUSES = ['awaiting_payment', 'received', 'preparing', 'ready', 'on_the_way', 'completed', 'cancelled'];

export const Order = model('Order', new Schema({
  code: { type: String, default: orderCode, unique: true },
  user: { ...ref('User'), index: true },
  customerName: { type: String, required: true },
  phone: { type: String, required: true },
  items: [new Schema({
    menuItem: ref('MenuItem'),
    name: String,
    priceCents: Number,
    qty: Number,
  }, { _id: false })],
  fulfilment: { type: String, enum: ['pickup', 'delivery'], required: true },
  address: String,
  deliveryArea: String,
  notes: String,
  subtotalCents: Number,
  deliveryFeeCents: Number,
  totalCents: Number,
  status: { type: String, enum: ORDER_STATUSES, default: 'awaiting_payment', index: true },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'unpaid', 'refund_due', 'refund_pending', 'refunded'],
    default: 'pending',
  },
  checkoutId: { type: String, index: true },
  payUrl: String,
  paidAt: Date,
  refundAttempt: { type: Number, default: 0 },
}, opts));

export const BOOKING_STATUSES = ['new', 'quoted', 'confirmed', 'declined'];
export const Booking = model('Booking', new Schema({
  user: { ...ref('User'), index: true },
  contactName: { type: String, required: true },
  phone: { type: String, required: true },
  email: String,
  eventType: { type: String, required: true },
  date: { type: String, required: true }, // YYYY-MM-DD, Johannesburg calendar day
  guests: { type: Number, required: true },
  location: { type: String, required: true },
  details: String,
  status: { type: String, enum: BOOKING_STATUSES, default: 'new' },
  quoteCents: Number,
}, opts));

const Settings = model('Settings', new Schema({
  _id: { type: String, default: 'shop' },
  acceptingOrders: { type: Boolean, default: true },
  deliveryFeeCents: { type: Number, default: 3500 },
}, { versionKey: false }));

export async function getSettings() {
  const s = await Settings.findById('shop').lean();
  return { acceptingOrders: s?.acceptingOrders ?? true, deliveryFeeCents: s?.deliveryFeeCents ?? 3500 };
}
export async function saveSettings(values) {
  await Settings.updateOne({ _id: 'shop' }, { $set: values }, { upsert: true });
  return getSettings();
}
