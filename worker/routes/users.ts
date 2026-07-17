// ============================================================
// User Routes — Full CRUD, role changes, profile updates
// ============================================================

import { Hono } from 'hono';
import type { Bindings } from '../index';
import type { User, UpdateUserRoleRequest, UpdateProfileRequest } from '../../shared/types';

export const userRoutes = new Hono<{ Bindings: Bindings }>();

// ---------- GET /users ----------
userRoutes.get('/users', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, email, role FROM users ORDER BY name ASC'
  ).all<User>();
  return c.json(results);
});

// ---------- PUT /users/:id/role ----------
userRoutes.put('/users/:id/role', async (c) => {
  const { id } = c.req.param();
  const { role, userId: actorId } = await c.req.json<UpdateUserRoleRequest>();

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
  if (!target) return c.json({ error: 'User not found' }, 404);

  const oldRole = target.role;
  await c.env.DB.prepare('UPDATE users SET role = ?, updated_at = datetime(\'now\') WHERE id = ?')
    .bind(role, id).run();

  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
  ).bind(crypto.randomUUID(), 'CHANGE_USER_ROLE', actorId, `Changed role of user ${target.name} from ${oldRole} to ${role}`).run();

  const updated = await c.env.DB.prepare('SELECT id, name, email, role FROM users WHERE id = ?').bind(id).first<User>();
  return c.json(updated);
});

// ---------- PUT /users/:id (update profile by admin) ----------
userRoutes.put('/users/:id', async (c) => {
  const { id } = c.req.param();
  const { name, email, password } = await c.req.json<UpdateProfileRequest>();

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
  if (!target) return c.json({ error: 'User not found' }, 404);

  if (email && email.toLowerCase() !== (target.email || '').toLowerCase()) {
    const conflict = await c.env.DB.prepare(
      'SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?'
    ).bind(email, id).first();
    if (conflict) {
      return c.json({ error: `The email address "${email}" is already in use by another user.` }, 400);
    }
  }

  const updatedFields: string[] = [];
  if (name) { await c.env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, id).run(); updatedFields.push('name'); }
  if (email) { await c.env.DB.prepare('UPDATE users SET email = ? WHERE id = ?').bind(email, id).run(); updatedFields.push('email'); }
  if (password) { await c.env.DB.prepare('UPDATE users SET password = ? WHERE id = ?').bind(password, id).run(); updatedFields.push('password'); }

  await c.env.DB.prepare('UPDATE users SET updated_at = datetime(\'now\') WHERE id = ?').bind(id).run();

  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
  ).bind(crypto.randomUUID(), 'UPDATE_USER', id, `Admin updated profile fields (${updatedFields.join(', ')}) for user ${target.name}`).run();

  const updated = await c.env.DB.prepare('SELECT id, name, email, role FROM users WHERE id = ?').bind(id).first<User>();
  return c.json(updated);
});

// ---------- DELETE /users/:id ----------
userRoutes.delete('/users/:id', async (c) => {
  const { id } = c.req.param();
  const actorId = c.req.query('actorId') || '';

  const target = await c.env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<User>();
  if (!target) return c.json({ error: 'User not found' }, 404);

  if (actorId === id) {
    return c.json({ error: 'You cannot delete your own account.' }, 400);
  }

  // Nullify references in papers and versions
  await c.env.DB.prepare('UPDATE papers SET uploaded_by = ? WHERE uploaded_by = ?').bind('deleted-user', id).run();
  await c.env.DB.prepare('UPDATE paper_versions SET uploaded_by = ? WHERE uploaded_by = ?').bind('deleted-user', id).run();
  await c.env.DB.prepare('DELETE FROM audit_logs WHERE user_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();

  if (actorId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DELETE_USER', actorId, `Deleted user: ${target.name} (${target.email})`).run();
  }

  return c.json({ success: true });
});
