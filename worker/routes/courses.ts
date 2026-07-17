// ============================================================
// Course Routes — Full CRUD for courses
// ============================================================

import { Hono } from 'hono';
import type { Bindings } from '../index';
import type { Course, CreateCourseRequest, UpdateCourseRequest } from '../../shared/types';

export const courseRoutes = new Hono<{ Bindings: Bindings }>();

// ---------- GET /courses ----------
courseRoutes.get('/courses', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT id, code, title, created_at as createdAt FROM courses ORDER BY created_at DESC'
  ).all<Course>();
  return c.json(results);
});

// ---------- POST /courses ----------
courseRoutes.post('/courses', async (c) => {
  const { code, title, userId } = await c.req.json<CreateCourseRequest>();

  if (!code || !title) {
    return c.json({ error: 'Course code and title are required.' }, 400);
  }

  const exists = await c.env.DB.prepare(
    'SELECT id FROM courses WHERE UPPER(code) = UPPER(?)'
  ).bind(code.trim()).first();
  if (exists) {
    return c.json({ error: 'A course with this code already exists.' }, 400);
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await c.env.DB.prepare(
    'INSERT INTO courses (id, code, title, created_at) VALUES (?, ?, ?, ?)'
  ).bind(id, code.trim().toUpperCase(), title.trim(), now).run();

  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), 'CREATE_COURSE', userId, `Registered new course: ${code.trim().toUpperCase()} - ${title.trim()}`, now).run();
  }

  return c.json<Course>({ id, code: code.trim().toUpperCase(), title: title.trim(), createdAt: now }, 201);
});

// ---------- PUT /courses/:id (update) ----------
courseRoutes.put('/courses/:id', async (c) => {
  const { id } = c.req.param();
  const { code, title, userId } = await c.req.json<UpdateCourseRequest>();

  const existing = await c.env.DB.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<Course>();
  if (!existing) return c.json({ error: 'Course not found.' }, 404);

  const newCode = code?.trim().toUpperCase() || existing.code;
  const newTitle = title?.trim() || existing.title;

  if (code && newCode !== existing.code.toUpperCase()) {
    const conflict = await c.env.DB.prepare(
      'SELECT id FROM courses WHERE UPPER(code) = UPPER(?) AND id != ?'
    ).bind(code.trim(), id).first();
    if (conflict) {
      return c.json({ error: 'A course with this code already exists.' }, 400);
    }
  }

  await c.env.DB.prepare(
    'UPDATE courses SET code = ?, title = ? WHERE id = ?'
  ).bind(newCode, newTitle, id).run();

  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'UPDATE_COURSE', userId, `Updated course: ${newCode} - ${newTitle}`).run();
  }

  const updated = await c.env.DB.prepare(
    'SELECT id, code, title, created_at as createdAt FROM courses WHERE id = ?'
  ).bind(id).first<Course>();
  return c.json(updated);
});

// ---------- DELETE /courses/:id ----------
courseRoutes.delete('/courses/:id', async (c) => {
  const { id } = c.req.param();
  const userId = c.req.query('userId') || '';

  const course = await c.env.DB.prepare('SELECT * FROM courses WHERE id = ?').bind(id).first<Course>();
  if (!course) return c.json({ error: 'Course not found.' }, 404);

  await c.env.DB.prepare('DELETE FROM courses WHERE id = ?').bind(id).run();

  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, timestamp) VALUES (?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DELETE_COURSE', userId, `Deleted course: ${course.code} - ${course.title}`).run();
  }

  return c.json({ success: true });
});
