-- ============================================================
-- D1 Database Schema for Assessment Paper Repository
-- ============================================================

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK(role IN ('coordinator', 'lecturer')),
  password TEXT NOT NULL DEFAULT 'password123',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Courses table
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Papers table (main paper metadata)
CREATE TABLE IF NOT EXISTS papers (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'pdf',
  assessment_type TEXT NOT NULL DEFAULT 'QUIZ' CHECK(assessment_type IN ('QUIZ', 'TEST', 'ASSIGNMENT', 'CASE STUDY', 'PRESENTATION')),
  assessment_set TEXT NOT NULL DEFAULT 'Set A',
  marking_scheme_filename TEXT,
  marking_scheme_original_name TEXT,
  marking_scheme_extracted_text TEXT,
  extracted_text TEXT,
  title TEXT,
  course_code TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

-- Paper tags (many-to-many)
CREATE TABLE IF NOT EXISTS paper_tags (
  paper_id TEXT NOT NULL,
  tag TEXT NOT NULL,
  PRIMARY KEY (paper_id, tag),
  FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
);

-- Paper versions
CREATE TABLE IF NOT EXISTS paper_versions (
  id TEXT PRIMARY KEY,
  paper_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  original_name TEXT NOT NULL,
  uploaded_by TEXT NOT NULL,
  file_type TEXT NOT NULL DEFAULT 'pdf',
  assessment_type TEXT NOT NULL DEFAULT 'QUIZ',
  assessment_set TEXT NOT NULL DEFAULT 'Set A',
  marking_scheme_filename TEXT,
  marking_scheme_original_name TEXT,
  title TEXT,
  course_code TEXT,
  uploaded_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE
);

-- Version tags (many-to-many)
CREATE TABLE IF NOT EXISTS version_tags (
  version_id TEXT NOT NULL,
  tag TEXT NOT NULL,
  PRIMARY KEY (version_id, tag),
  FOREIGN KEY (version_id) REFERENCES paper_versions(id) ON DELETE CASCADE
);

-- Invitations
CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'accepted')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  accepted_at TEXT,
  expires_at TEXT
);

-- Mock emails
CREATE TABLE IF NOT EXISTS emails (
  id TEXT PRIMARY KEY,
  to_email TEXT NOT NULL,
  subject TEXT NOT NULL,
  body TEXT NOT NULL,
  sent_at TEXT NOT NULL DEFAULT (datetime('now')),
  invitation_id TEXT,
  FOREIGN KEY (invitation_id) REFERENCES invitations(id)
);

-- Audit logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  user_id TEXT NOT NULL,
  details TEXT NOT NULL,
  paper_id TEXT,
  timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_papers_uploaded_by ON papers(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_papers_assessment_type ON papers(assessment_type);
CREATE INDEX IF NOT EXISTS idx_papers_course_code ON papers(course_code);
CREATE INDEX IF NOT EXISTS idx_papers_created_at ON papers(created_at);
CREATE INDEX IF NOT EXISTS idx_paper_versions_paper_id ON paper_versions(paper_id);
CREATE INDEX IF NOT EXISTS idx_invitations_status ON invitations(status);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_paper_id ON audit_logs(paper_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs(timestamp);

-- Seed data: default users
INSERT OR IGNORE INTO users (id, name, email, role, password) VALUES
  ('1', 'Alice (Coordinator)', 'alice@corevault.edu', 'coordinator', 'password123'),
  ('2', 'Bob (Lecturer)', 'bob@corevault.edu', 'lecturer', 'password123'),
  ('3', 'Wilson (Coordinator)', 'wilson@poliku.edu.my', 'coordinator', 'admin1234');

-- Seed data: default courses
INSERT OR IGNORE INTO courses (id, code, title) VALUES
  ('c1', 'DJJ10243', 'Academic Writing & Presentation'),
  ('c2', 'MAT201', 'Advanced Calculus'),
  ('c3', 'CSE101', 'Introduction to Computer Science'),
  ('c4', 'ENG102', 'Technical Communication');
