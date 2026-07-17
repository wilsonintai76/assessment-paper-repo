// ============================================================
// Invitation Routes — create, verify, accept invitations
// ============================================================

import { Hono } from 'hono';
import type { Bindings } from '../index';
import type { Invitation, MockEmail, User } from '../../shared/types';
import { InvitationService } from '../services/InvitationService';

export const invitationRoutes = new Hono<{ Bindings: Bindings }>();

// ---------- GET /invitations ----------
invitationRoutes.get('/invitations', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, name, email, status, created_at as createdAt, expires_at as expiresAt, accepted_at as acceptedAt FROM invitations ORDER BY created_at DESC'
  ).all<Invitation>();
  return c.json(results);
});

// ---------- GET /invitations/emails ----------
invitationRoutes.get('/invitations/emails', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, to_email as "to", subject, body, sent_at as sentAt, invitation_id as invitationId FROM emails ORDER BY sent_at DESC'
  ).all<MockEmail>();
  return c.json(results);
});

// ---------- POST /invitations ----------
invitationRoutes.post('/invitations', async (c) => {
  try {
    const { name, userId } = await c.req.json<{ name: string; userId: string }>();
    if (!name) return c.json({ error: 'Name is required' }, 400);

    const invitation = InvitationService.createInvitation(name);

    await c.env.DB.prepare(
      'INSERT INTO invitations (id, name, email, status, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(invitation.id, invitation.name, invitation.email, invitation.status, invitation.createdAt, invitation.expiresAt).run();

    const newUserId = crypto.randomUUID();
    await c.env.DB.prepare(
      'INSERT INTO users (id, name, email, role, password, created_at, updated_at) VALUES (?, ?, ?, ?, ?, datetime(\'now\'), datetime(\'now\'))'
    ).bind(newUserId, name, null, 'lecturer', 'password123').run();

    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'CREATE_INVITATION', userId, `Created invitation for ${name}`).run();

    return c.json(invitation);
  } catch (e: any) {
    return c.json({ error: e.message || 'Server error' }, 500);
  }
});

// ---------- GET /invitations/:token ----------
invitationRoutes.get('/invitations/:token', async (c) => {
  const { token } = c.req.param();
  const invitation = await c.env.DB.prepare(
    'SELECT id, name, email, status, created_at as createdAt, expires_at as expiresAt, accepted_at as acceptedAt FROM invitations WHERE id = ?'
  ).bind(token).first<Invitation>();
  if (!invitation) return c.json({ error: 'Invitation code not found or expired.' }, 400);

  const verification = InvitationService.verifyInvitationFromDB(invitation);
  if (!verification.valid) return c.json({ error: verification.error }, 400);

  return c.json(invitation);
});

// ---------- POST /invitations/:token/accept ----------
invitationRoutes.post('/invitations/:token/accept', async (c) => {
  const { token } = c.req.param();
  const { name, email, password } = await c.req.json<{ name: string; email: string; password: string }>();
  if (!password) return c.json({ error: 'Password is required to set up your profile.' }, 400);

  const invitation = await c.env.DB.prepare(
    'SELECT id, name, email, status, created_at as createdAt, expires_at as expiresAt, accepted_at as acceptedAt FROM invitations WHERE id = ?'
  ).bind(token).first<Invitation>();
  if (!invitation) return c.json({ error: 'Invitation code not found.' }, 400);

  const verification = InvitationService.verifyInvitationFromDB(invitation);
  if (!verification.valid) return c.json({ error: verification.error }, 400);

  // Update invitation
  await c.env.DB.prepare(
    'UPDATE invitations SET status = \'accepted\', accepted_at = datetime(\'now\') WHERE id = ?'
  ).bind(token).run();

  // Find the pre-created user (no email yet — matched by name and null email)
  const user = await c.env.DB.prepare(
    'SELECT id, name, email, role, password FROM users WHERE email IS NULL AND name = ?'
  ).bind(invitation.name).first<User & { password: string }>();
  if (user) {
    const actualEmail = email || '';
    await c.env.DB.prepare(
      'UPDATE users SET name = ?, email = ?, password = ?, updated_at = datetime(\'now\') WHERE id = ?'
    ).bind(name || user.name, actualEmail, password, user.id).run();

    // Update the invitation record with the new email
    await c.env.DB.prepare(
      'UPDATE invitations SET email = ? WHERE id = ?'
    ).bind(actualEmail, token).run();

    const updated = await c.env.DB.prepare('SELECT id, name, email, role FROM users WHERE id = ?').bind(user.id).first<User>();

    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'ACCEPT_INVITATION', user.id, `User ${updated?.name} accepted invitation, updated profile and joined as lecturer`).run();

    return c.json({ success: true, user: updated });
  }

  return c.json({ error: 'Associated user account not found.' }, 400);
});

// ---------- DELETE /invitations/:id ----------
invitationRoutes.delete('/invitations/:id', async (c) => {
  const { id } = c.req.param();
  const userId = c.req.query('userId') || '';

  const invitation = await c.env.DB.prepare(
    'SELECT id, name, email, status FROM invitations WHERE id = ?'
  ).bind(id).first<Invitation>();
  if (!invitation) return c.json({ error: 'Invitation not found.' }, 404);

  // Remove associated user if still pending
  if (invitation.status === 'pending') {
    await c.env.DB.prepare('DELETE FROM users WHERE email IS NULL AND name = ?').bind(invitation.name).run();
  }
  await c.env.DB.prepare('DELETE FROM invitations WHERE id = ?').bind(id).run();

  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DELETE_INVITATION', userId, `Deleted invitation for ${invitation.name}`).run();
  }

  return c.json({ success: true });
});

// ---------- DELETE /invitations/emails/:id ----------
invitationRoutes.delete('/invitations/emails/:id', async (c) => {
  const { id } = c.req.param();
  const userId = c.req.query('userId') || '';

  const email = await c.env.DB.prepare(
    'SELECT id, to_email as "to", subject FROM emails WHERE id = ?'
  ).bind(id).first<MockEmail>();
  if (!email) return c.json({ error: 'Email log not found.' }, 404);

  await c.env.DB.prepare('DELETE FROM emails WHERE id = ?').bind(id).run();

  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DELETE_EMAIL_LOG', userId, `Deleted email log to ${email.to}`).run();
  }

  return c.json({ success: true });
});
