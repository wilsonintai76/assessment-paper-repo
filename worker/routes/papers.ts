// ============================================================
// Paper Routes — Upload, Download, View, Search, Delete, Revert
// Uses R2 for file storage, D1 for metadata
// ============================================================

import { Hono } from 'hono';
import type { Bindings } from '../index';
import type { Paper, PaperVersion, AuditLog } from '../../shared/types';

export const paperRoutes = new Hono<{ Bindings: Bindings }>();

// ---------- GET /papers (search & filter) ----------
paperRoutes.get('/papers', async (c) => {
  const q = c.req.query('q')?.toLowerCase() || '';
  const tag = c.req.query('tag')?.toLowerCase() || '';
  const author = c.req.query('author')?.toLowerCase() || '';
  const startDate = c.req.query('startDate') || '';
  const endDate = c.req.query('endDate') || '';
  const contentQuery = c.req.query('contentQuery')?.toLowerCase() || '';
  const fileType = c.req.query('fileType')?.toLowerCase() || '';
  const assessmentType = c.req.query('assessmentType')?.toUpperCase() || '';

  let query = `
    SELECT p.*, GROUP_CONCAT(pt.tag) as tag_list
    FROM papers p
    LEFT JOIN paper_tags pt ON p.id = pt.paper_id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (q) {
    query += ` AND (LOWER(p.original_name) LIKE ? OR EXISTS (SELECT 1 FROM paper_tags WHERE paper_id = p.id AND LOWER(tag) LIKE ?))`;
    params.push(`%${q}%`, `%${q}%`);
  }
  if (tag) {
    query += ` AND EXISTS (SELECT 1 FROM paper_tags WHERE paper_id = p.id AND LOWER(tag) = ?)`;
    params.push(tag);
  }
  if (author) {
    query += ` AND p.uploaded_by = ?`;
    params.push(author);
  }
  if (startDate) {
    query += ` AND p.created_at >= ?`;
    params.push(startDate);
  }
  if (endDate) {
    query += ` AND p.created_at <= ?`;
    params.push(endDate + 'T23:59:59');
  }
  if (contentQuery) {
    query += ` AND LOWER(p.extracted_text) LIKE ?`;
    params.push(`%${contentQuery}%`);
  }
  if (fileType) {
    query += ` AND LOWER(p.file_type) = ?`;
    params.push(fileType);
  }
  if (assessmentType) {
    query += ` AND UPPER(p.assessment_type) = ?`;
    params.push(assessmentType);
  }

  query += ` GROUP BY p.id ORDER BY p.created_at DESC`;

  const { results } = await c.env.DB.prepare(query).bind(...params).all<any>();

  // Map results: parse tag_list to array, exclude extracted_text from list view
  const papers = results.map((r: any) => ({
    id: r.id,
    filename: r.filename,
    originalName: r.original_name,
    tags: r.tag_list ? r.tag_list.split(',') : [],
    uploadedBy: r.uploaded_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    fileType: r.file_type,
    assessmentType: r.assessment_type,
    assessmentSet: r.assessment_set,
    markingSchemeFilename: r.marking_scheme_filename,
    markingSchemeOriginalName: r.marking_scheme_original_name,
    title: r.title,
    courseCode: r.course_code,
    versions: [],
  }));

  return c.json(papers);
});

// ---------- GET /audit-logs ----------
paperRoutes.get('/audit-logs', async (c) => {
  const paperId = c.req.query('paperId') || '';

  let query = 'SELECT * FROM audit_logs';
  const params: any[] = [];
  if (paperId) {
    query += ' WHERE paper_id = ?';
    params.push(paperId);
  }
  query += ' ORDER BY timestamp DESC';

  const { results } = paperId
    ? await c.env.DB.prepare(query).bind(...params).all<any>()
    : await c.env.DB.prepare(query).all<any>();

  const logs = results.map((r: any) => ({
    id: r.id,
    action: r.action,
    userId: r.user_id,
    details: r.details,
    paperId: r.paper_id,
    timestamp: r.timestamp,
  }));

  return c.json(logs);
});

// ---------- GET /papers/:id (full details with versions) ----------
paperRoutes.get('/papers/:id', async (c) => {
  const { id } = c.req.param();

  const paper = await c.env.DB.prepare(`
    SELECT p.*, GROUP_CONCAT(pt.tag) as tag_list
    FROM papers p
    LEFT JOIN paper_tags pt ON p.id = pt.paper_id
    WHERE p.id = ?
    GROUP BY p.id
  `).bind(id).first<any>();

  if (!paper) return c.json({ error: 'Paper not found' }, 404);

  // Get versions
  const { results: versionRows } = await c.env.DB.prepare(
    'SELECT * FROM paper_versions WHERE paper_id = ? ORDER BY uploaded_at DESC'
  ).bind(id).all<any>();

  const versions: PaperVersion[] = [];
  for (const v of versionRows) {
    const { results: vTags } = await c.env.DB.prepare(
      'SELECT tag FROM version_tags WHERE version_id = ?'
    ).bind(v.id).all<{ tag: string }>();

    versions.push({
      id: v.id,
      filename: v.filename,
      originalName: v.original_name,
      uploadedAt: v.uploaded_at,
      uploadedBy: v.uploaded_by,
      tags: vTags.map(t => t.tag),
      assessmentType: v.assessment_type,
      assessmentSet: v.assessment_set,
      markingSchemeFilename: v.marking_scheme_filename,
      markingSchemeOriginalName: v.marking_scheme_original_name,
      title: v.title,
      courseCode: v.course_code,
    });
  }

  return c.json({
    id: paper.id,
    filename: paper.filename,
    originalName: paper.original_name,
    tags: paper.tag_list ? paper.tag_list.split(',') : [],
    uploadedBy: paper.uploaded_by,
    createdAt: paper.created_at,
    updatedAt: paper.updated_at,
    extractedText: paper.extracted_text,
    fileType: paper.file_type,
    assessmentType: paper.assessment_type,
    assessmentSet: paper.assessment_set,
    markingSchemeFilename: paper.marking_scheme_filename,
    markingSchemeOriginalName: paper.marking_scheme_original_name,
    markingSchemeExtractedText: paper.marking_scheme_extracted_text,
    title: paper.title,
    courseCode: paper.course_code,
    versions,
  });
});

// ---------- POST /papers (upload) ----------
paperRoutes.post('/papers', async (c) => {
  const formData = await c.req.formData();

  const file = formData.get('file') as File | null;
  const markingScheme = formData.get('markingScheme') as File | null;
  const userId = formData.get('userId')?.toString() || '';
  const tagsStr = formData.get('tags')?.toString() || '[]';
  const paperId = formData.get('paperId')?.toString() || '';
  const assessmentType = formData.get('assessmentType')?.toString() || 'QUIZ';
  const assessmentSet = formData.get('assessmentSet')?.toString() || 'Set A';
  const title = formData.get('title')?.toString() || '';
  const courseCode = formData.get('courseCode')?.toString() || '';

  if (!file) return c.json({ error: 'No question paper file uploaded' }, 400);

  const tags: string[] = JSON.parse(tagsStr);
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'pdf';
  const now = new Date().toISOString();

  // Upload file to R2
  const fileKey = `${crypto.randomUUID()}.${fileExt}`;
  await c.env.PAPERS_BUCKET.put(fileKey, file.stream(), {
    httpMetadata: { contentType: file.type },
    customMetadata: { originalName: file.name, uploadedBy: userId },
  });

  // Upload marking scheme to R2 if provided
  let markingSchemeKey: string | undefined;
  if (markingScheme) {
    const msExt = markingScheme.name.split('.').pop()?.toLowerCase() || 'pdf';
    markingSchemeKey = `${crypto.randomUUID()}.${msExt}`;
    await c.env.PAPERS_BUCKET.put(markingSchemeKey, markingScheme.stream(), {
      httpMetadata: { contentType: markingScheme.type },
      customMetadata: { originalName: markingScheme.name, isMarkingScheme: 'true' },
    });
  }

  // Extract text from PDF if possible
  let extractedText = '';
  if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      extractedText = await extractPdfText(arrayBuffer);
    } catch {
      // PDF extraction may fail in Workers environment; that's okay
    }
  }

  if (paperId) {
    // Update existing paper — new version
    const existing = await c.env.DB.prepare('SELECT * FROM papers WHERE id = ?').bind(paperId).first();
    if (!existing) return c.json({ error: 'Paper not found' }, 404);

    const versionId = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO paper_versions (id, paper_id, filename, original_name, uploaded_by, file_type, assessment_type, assessment_set, marking_scheme_filename, marking_scheme_original_name, title, course_code, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(versionId, paperId, fileKey, file.name, userId, fileExt, assessmentType, assessmentSet, markingSchemeKey || null, markingScheme?.name || null, title || null, courseCode || null, now).run();

    // Version tags
    for (const tag of tags) {
      await c.env.DB.prepare('INSERT OR IGNORE INTO version_tags (version_id, tag) VALUES (?, ?)').bind(versionId, tag).run();
    }

    // Update main paper record
    await c.env.DB.prepare(
      `UPDATE papers SET filename = ?, original_name = ?, file_type = ?, assessment_type = ?, assessment_set = ?,
       marking_scheme_filename = ?, marking_scheme_original_name = ?, extracted_text = ?, title = ?, course_code = ?, updated_at = ? WHERE id = ?`
    ).bind(fileKey, file.name, fileExt, assessmentType, assessmentSet, markingSchemeKey || null, markingScheme?.name || null, extractedText, title || null, courseCode || null, now, paperId).run();

    // Replace tags
    await c.env.DB.prepare('DELETE FROM paper_tags WHERE paper_id = ?').bind(paperId).run();
    for (const tag of tags) {
      await c.env.DB.prepare('INSERT OR IGNORE INTO paper_tags (paper_id, tag) VALUES (?, ?)').bind(paperId, tag).run();
    }

    // Audit
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), 'UPDATE_PAPER_VERSION', userId, `Uploaded new version of paper: ${file.name} (${assessmentType}, ${assessmentSet})`, paperId, now).run();

    return c.json({ success: true, id: paperId });
  } else {
    // New paper
    const newId = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO papers (id, filename, original_name, uploaded_by, file_type, assessment_type, assessment_set, marking_scheme_filename, marking_scheme_original_name, extracted_text, title, course_code, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(newId, fileKey, file.name, userId, fileExt, assessmentType, assessmentSet, markingSchemeKey || null, markingScheme?.name || null, extractedText, title || null, courseCode || null, now, now).run();

    // Tags
    for (const tag of tags) {
      await c.env.DB.prepare('INSERT OR IGNORE INTO paper_tags (paper_id, tag) VALUES (?, ?)').bind(newId, tag).run();
    }

    // Initial version
    const versionId = crypto.randomUUID();
    await c.env.DB.prepare(
      `INSERT INTO paper_versions (id, paper_id, filename, original_name, uploaded_by, file_type, assessment_type, assessment_set, marking_scheme_filename, marking_scheme_original_name, title, course_code, uploaded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(versionId, newId, fileKey, file.name, userId, fileExt, assessmentType, assessmentSet, markingSchemeKey || null, markingScheme?.name || null, title || null, courseCode || null, now).run();

    for (const tag of tags) {
      await c.env.DB.prepare('INSERT OR IGNORE INTO version_tags (version_id, tag) VALUES (?, ?)').bind(versionId, tag).run();
    }

    // Audit
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)'
    ).bind(crypto.randomUUID(), 'UPLOAD_PAPER', userId, `Uploaded new paper: ${file.name} (${assessmentType}, ${assessmentSet})`, newId, now).run();

    return c.json({ success: true, id: newId });
  }
});

// ---------- GET /papers/:id/download ----------
paperRoutes.get('/papers/:id/download', async (c) => {
  const { id } = c.req.param();
  const versionId = c.req.query('versionId') || '';
  const isMarkingScheme = c.req.query('isMarkingScheme') === 'true';
  const userId = c.req.query('userId') || '';

  let filename: string | undefined;
  let originalName: string | undefined;

  if (versionId) {
    const version = await c.env.DB.prepare('SELECT * FROM paper_versions WHERE id = ?').bind(versionId).first<any>();
    if (!version) return c.json({ error: 'Version not found' }, 404);
    filename = isMarkingScheme ? version.marking_scheme_filename : version.filename;
    originalName = isMarkingScheme ? version.marking_scheme_original_name : version.original_name;
  } else {
    const paper = await c.env.DB.prepare('SELECT * FROM papers WHERE id = ?').bind(id).first<any>();
    if (!paper) return c.json({ error: 'Paper not found' }, 404);
    filename = isMarkingScheme ? paper.marking_scheme_filename : paper.filename;
    originalName = isMarkingScheme ? paper.marking_scheme_original_name : paper.original_name;
  }

  if (!filename) return c.json({ error: 'File not found' }, 404);

  const object = await c.env.PAPERS_BUCKET.get(filename);
  if (!object) return c.json({ error: 'File not found in storage' }, 404);

  // Audit
  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DOWNLOAD_PAPER', userId, `Downloaded ${isMarkingScheme ? 'marking scheme for ' : ''}paper: ${originalName}`, id).run();
  }

  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || 'application/pdf');
  headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(originalName || 'paper.pdf')}"`);
  headers.set('Cache-Control', 'private, max-age=3600');

  return new Response(object.body, { headers });
});

// ---------- GET /papers/:id/view ----------
paperRoutes.get('/papers/:id/view', async (c) => {
  const { id } = c.req.param();
  const versionId = c.req.query('versionId') || '';
  const isMarkingScheme = c.req.query('isMarkingScheme') === 'true';
  const userId = c.req.query('userId') || '';

  let filename: string | undefined;
  let originalName: string | undefined;

  if (versionId) {
    const version = await c.env.DB.prepare('SELECT * FROM paper_versions WHERE id = ?').bind(versionId).first<any>();
    if (!version) return c.json({ error: 'Version not found' }, 404);
    filename = isMarkingScheme ? version.marking_scheme_filename : version.filename;
    originalName = isMarkingScheme ? version.marking_scheme_original_name : version.original_name;
  } else {
    const paper = await c.env.DB.prepare('SELECT * FROM papers WHERE id = ?').bind(id).first<any>();
    if (!paper) return c.json({ error: 'Paper not found' }, 404);
    filename = isMarkingScheme ? paper.marking_scheme_filename : paper.filename;
    originalName = isMarkingScheme ? paper.marking_scheme_original_name : paper.original_name;
  }

  if (!filename) return c.json({ error: 'File not found' }, 404);

  const object = await c.env.PAPERS_BUCKET.get(filename);
  if (!object) return c.json({ error: 'File not found in storage' }, 404);

  // Audit
  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'VIEW_PAPER', userId, `Viewed inline ${isMarkingScheme ? 'marking scheme for ' : ''}paper: ${originalName}`, id).run();
  }

  const contentType = object.httpMetadata?.contentType || 'application/pdf';
  const headers = new Headers();
  headers.set('Content-Type', contentType);
  headers.set('Content-Disposition', `inline; filename="${encodeURIComponent(originalName || 'paper.pdf')}"`);
  headers.set('Cache-Control', 'private, max-age=3600');

  return new Response(object.body, { headers });
});

// ---------- DELETE /papers/:id ----------
paperRoutes.delete('/papers/:id', async (c) => {
  const { id } = c.req.param();
  const userId = c.req.query('userId') || '';

  const paper = await c.env.DB.prepare('SELECT * FROM papers WHERE id = ?').bind(id).first<any>();
  if (!paper) return c.json({ error: 'Paper not found' }, 404);

  // Delete R2 files (best effort)
  try { await c.env.PAPERS_BUCKET.delete(paper.filename); } catch {}
  if (paper.marking_scheme_filename) {
    try { await c.env.PAPERS_BUCKET.delete(paper.marking_scheme_filename); } catch {}
  }

  // Delete versions' R2 files
  const { results: versions } = await c.env.DB.prepare('SELECT filename, marking_scheme_filename FROM paper_versions WHERE paper_id = ?').bind(id).all<any>();
  for (const v of versions) {
    try { await c.env.PAPERS_BUCKET.delete(v.filename); } catch {}
    if (v.marking_scheme_filename) {
      try { await c.env.PAPERS_BUCKET.delete(v.marking_scheme_filename); } catch {}
    }
  }

  // Delete from DB (cascades to tags, versions)
  await c.env.DB.prepare('DELETE FROM version_tags WHERE version_id IN (SELECT id FROM paper_versions WHERE paper_id = ?)').bind(id).run();
  await c.env.DB.prepare('DELETE FROM paper_versions WHERE paper_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM paper_tags WHERE paper_id = ?').bind(id).run();
  await c.env.DB.prepare('DELETE FROM papers WHERE id = ?').bind(id).run();

  // Audit
  if (userId) {
    await c.env.DB.prepare(
      'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, datetime(\'now\'))'
    ).bind(crypto.randomUUID(), 'DELETE_PAPER', userId, `Deleted paper: ${paper.original_name}`, id).run();
  }

  return c.json({ success: true });
});

// ---------- POST /papers/:id/revert ----------
paperRoutes.post('/papers/:id/revert', async (c) => {
  const { id } = c.req.param();
  const { userId, versionId } = await c.req.json<{ userId: string; versionId: string }>();

  const paper = await c.env.DB.prepare('SELECT * FROM papers WHERE id = ?').bind(id).first<any>();
  if (!paper) return c.json({ error: 'Paper not found' }, 404);

  const version = await c.env.DB.prepare('SELECT * FROM paper_versions WHERE id = ? AND paper_id = ?').bind(versionId, id).first<any>();
  if (!version) return c.json({ error: 'Version not found' }, 404);

  const newVersionId = crypto.randomUUID();
  const now = new Date().toISOString();

  // Create new version from reverted version
  await c.env.DB.prepare(
    `INSERT INTO paper_versions (id, paper_id, filename, original_name, uploaded_by, file_type, assessment_type, assessment_set, marking_scheme_filename, marking_scheme_original_name, title, course_code, uploaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(newVersionId, id, version.filename, version.original_name, userId, version.file_type, version.assessment_type, version.assessment_set, version.marking_scheme_filename, version.marking_scheme_original_name, version.title, version.course_code, now).run();

  // Copy tags
  const { results: oldTags } = await c.env.DB.prepare('SELECT tag FROM version_tags WHERE version_id = ?').bind(versionId).all<{ tag: string }>();
  for (const t of oldTags) {
    await c.env.DB.prepare('INSERT OR IGNORE INTO version_tags (version_id, tag) VALUES (?, ?)').bind(newVersionId, t.tag).run();
  }

  // Update main paper
  await c.env.DB.prepare(
    `UPDATE papers SET filename = ?, original_name = ?, file_type = ?, assessment_type = ?, assessment_set = ?, marking_scheme_filename = ?, marking_scheme_original_name = ?, updated_at = ? WHERE id = ?`
  ).bind(version.filename, version.original_name, version.file_type, version.assessment_type, version.assessment_set, version.marking_scheme_filename, version.marking_scheme_original_name, now, id).run();

  // Replace paper tags
  await c.env.DB.prepare('DELETE FROM paper_tags WHERE paper_id = ?').bind(id).run();
  for (const t of oldTags) {
    await c.env.DB.prepare('INSERT OR IGNORE INTO paper_tags (paper_id, tag) VALUES (?, ?)').bind(id, t.tag).run();
  }

  // Audit
  await c.env.DB.prepare(
    'INSERT INTO audit_logs (id, action, user_id, details, paper_id, timestamp) VALUES (?, ?, ?, ?, ?, ?)'
  ).bind(crypto.randomUUID(), 'REVERT_PAPER_VERSION', userId, `Reverted paper: ${version.original_name} to an older version`, id, now).run();

  return c.json({ success: true });
});

// ============================================================
// PDF Text Extraction Helper (basic, for Workers environment)
// ============================================================
async function extractPdfText(arrayBuffer: ArrayBuffer): Promise<string> {
  // In Cloudflare Workers, full PDF parsing is limited.
  // Basic approach: extract readable text from the raw buffer.
  const uint8 = new Uint8Array(arrayBuffer);
  const textDecoder = new TextDecoder('utf-8', { fatal: false });

  // Try to extract text between stream/endstream markers
  const str = textDecoder.decode(uint8);
  const textParts: string[] = [];
  const streamRegex = /stream\s([\s\S]*?)endstream/g;
  let match;
  while ((match = streamRegex.exec(str)) !== null) {
    const content = match[1];
    // Filter BT...ET text blocks
    const btRegex = /BT\s([\s\S]*?)ET/g;
    let btMatch;
    while ((btMatch = btRegex.exec(content)) !== null) {
      // Extract text from Tj, TJ, ' operators
      const tjRegex = /\(([^)]*)\)\s*Tj/g;
      let tjMatch;
      while ((tjMatch = tjRegex.exec(btMatch[1])) !== null) {
        textParts.push(tjMatch[1]);
      }
    }
  }

  return textParts.join(' ').substring(0, 100000); // Limit to 100KB
}
