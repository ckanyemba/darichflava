const api = (process.env.API_URL || 'http://127.0.0.1:4100').replace(/\/$/, '');
if (process.env.VERCEL && !process.env.API_URL) throw new Error('Set API_URL to the server project URL');

export default {
  agentRules: false,
  turbopack: { root: import.meta.dirname },
  // Proxying keeps the API on the same origin, so the sign-in cookie is first-party.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/api/:path*` }];
  },
};
