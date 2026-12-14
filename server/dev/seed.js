// Adds the starter menu to the database in MONGODB_URI, only if its menu is empty.
import mongoose from 'mongoose';
import { connect } from '../src/db.js';
import { seedMenu } from './sample.js';

if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI first');
await connect();
console.log((await seedMenu()) ? 'Starter menu added' : 'Menu already has items, nothing changed');
await mongoose.disconnect();
