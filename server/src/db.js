import mongoose from 'mongoose';

// Serverless instances are reused, so share one connection attempt per instance.
let pending;

export async function connect(uri = process.env.MONGODB_URI) {
  if (mongoose.connection.readyState === 1) return;
  pending ??= mongoose
    .connect(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000 })
    .finally(() => { pending = undefined; });
  await pending;
}
