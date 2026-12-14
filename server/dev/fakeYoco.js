// Stand-in for local development without a Yoco key: every payment succeeds instantly.
import { randomUUID } from 'node:crypto';

export function createFakeYoco() {
  const checkouts = new Map();
  return {
    async createCheckout({ amount, successUrl }) {
      const id = randomUUID();
      checkouts.set(id, { id, amount, status: 'completed' });
      return { id, redirectUrl: successUrl };
    },
    getCheckout: async (id) => checkouts.get(id),
    expireCheckout: async (id) => checkouts.get(id),
    refund: async () => ({ status: 'succeeded' }),
  };
}
