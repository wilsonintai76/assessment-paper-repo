// ============================================================
// Auth Routes — Login
// ============================================================

import { Hono } from 'hono';
import type { Bindings } from '../index';
import type { LoginRequest, LoginResponse } from '../../shared/types';

export const authRoutes = new Hono<{ Bindings: Bindings }>();

authRoutes.post('/login', async (c) => {
  const { email, password } = await c.req.json<LoginRequest>();

  if (!email || !password) {
    return c.json({ error: 'Email and password are required' }, 400);
  }

  const user = await c.env.DB.prepare(
    'SELECT id, name, email, role FROM users WHERE LOWER(email) = LOWER(?) AND password = ?'
  )
    .bind(email, password)
    .first<{ id: string; name: string; email: string; role: string }>();

  if (!user) {
    return c.json({ error: 'Invalid email or password' }, 401);
  }

  return c.json<LoginResponse>({
    success: true,
    user: { id: user.id, name: user.name, email: user.email, role: user.role as 'coordinator' | 'lecturer' },
  });
});
