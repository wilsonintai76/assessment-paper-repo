// ============================================================
// Hono Worker — Assessment Paper Repository API
// Cloudflare Workers + D1 + R2 + KV + Hono RPC
// ============================================================

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { authRoutes } from './routes/auth';
import { userRoutes } from './routes/users';
import { paperRoutes } from './routes/papers';
import { courseRoutes } from './routes/courses';
import { invitationRoutes } from './routes/invitations';

export type Bindings = {
  DB: D1Database;
  PAPERS_BUCKET: R2Bucket;
  KV: KVNamespace;
  ASSETS: { fetch: (req: Request) => Promise<Response> };
};

const app = new Hono<{ Bindings: Bindings }>();

// ---------- Middleware ----------
app.use('*', cors());

// ---------- API Routes ----------
app.route('/api', authRoutes);
app.route('/api', userRoutes);
app.route('/api', paperRoutes);
app.route('/api', courseRoutes);
app.route('/api', invitationRoutes);

// ---------- Health check ----------
app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ---------- Static assets (production) ----------
app.get('*', async (c) => {
  try {
    return await c.env.ASSETS.fetch(c.req.raw);
  } catch {
    // In development (wrangler dev), ASSETS binding may not be available
    return c.text('Frontend not available. Run `vite build` and deploy or use `wrangler dev`.', 404);
  }
});

export default app;

// Export the App type for Hono RPC on the frontend
export type AppType = typeof app;
