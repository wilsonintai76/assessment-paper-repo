import express from 'express';
import path from 'path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { createRequire } from 'module';
import { InvitationService } from './src/services/InvitationService';

const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

const app = express();
const PORT = 3000;

app.use(express.json());

// Set up storage
const UPLOADS_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const DB_FILE = path.join(process.cwd(), 'db.json');

// Initial Data Structure
interface DB {
  papers: any[];
  users: any[];
  auditLogs: any[];
  invitations?: any[];
  emails?: any[];
  courses?: any[];
}

const defaultDB: DB = {
  papers: [],
  users: [
    { id: '1', name: 'Alice (Coordinator)', email: 'alice@corevault.edu', role: 'coordinator' },
    { id: '2', name: 'Bob (Lecturer)', email: 'bob@corevault.edu', role: 'lecturer' },
    { id: '3', name: 'Wilson (Coordinator)', email: 'wilson@poliku.edu.my', role: 'coordinator' }
  ],
  auditLogs: [],
  invitations: [],
  emails: [],
  courses: [
    { id: 'c1', code: 'DJJ10243', title: 'Academic Writing & Presentation' },
    { id: 'c2', code: 'MAT201', title: 'Advanced Calculus' },
    { id: 'c3', code: 'CSE101', title: 'Introduction to Computer Science' },
    { id: 'c4', code: 'ENG102', title: 'Technical Communication' }
  ]
};

// Initialize DB
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify(defaultDB, null, 2));
}

function readDB(): DB {
  const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
  // Auto-migration
  if (!db.invitations) {
    db.invitations = [];
  }
  if (!db.emails) {
    db.emails = [];
  }
  if (!db.users) {
    db.users = [];
  }
  if (!db.papers) {
    db.papers = [];
  }
  if (!db.courses) {
    db.courses = [
      { id: 'c1', code: 'DJJ10243', title: 'Academic Writing & Presentation' },
      { id: 'c2', code: 'MAT201', title: 'Advanced Calculus' },
      { id: 'c3', code: 'CSE101', title: 'Introduction to Computer Science' },
      { id: 'c4', code: 'ENG102', title: 'Technical Communication' }
    ];
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }
  db.papers.forEach((p: any) => {
    if (!p.assessmentType) {
      p.assessmentType = 'QUIZ';
    }
    if (!p.assessmentSet) {
      p.assessmentSet = 'Set A';
    }
  });
  db.users.forEach((u: any) => {
    if (!u.email) {
      u.email = `${u.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@corevault.edu`;
    }
    if (!u.password) {
      u.password = 'password123';
    }
  });
  return db;
}

function writeDB(db: DB) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function logAudit(db: DB, action: string, userId: string, details: string, paperId?: string) {
  db.auditLogs.push({
    id: uuidv4(),
    action,
    userId,
    details,
    paperId,
    timestamp: new Date().toISOString()
  });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  }
});
const upload = multer({ storage });

// API Routes

// Get all users
app.get('/api/users', (req, res) => {
  const db = readDB();
  res.json(db.users);
});

// Get all courses
app.get('/api/courses', (req, res) => {
  const db = readDB();
  res.json(db.courses || []);
});

// Add a new course
app.post('/api/courses', (req, res) => {
  const db = readDB();
  const { code, title, userId } = req.body;
  if (!code || !title) {
    return res.status(400).json({ error: 'Course code and title are required.' });
  }

  // Check if course code already exists
  const exists = db.courses?.some((c: any) => c.code.trim().toUpperCase() === code.trim().toUpperCase());
  if (exists) {
    return res.status(400).json({ error: 'A course with this code already exists.' });
  }

  const newCourse = {
    id: uuidv4(),
    code: code.trim().toUpperCase(),
    title: title.trim(),
    createdAt: new Date().toISOString()
  };

  if (!db.courses) {
    db.courses = [];
  }
  db.courses.push(newCourse);

  if (userId) {
    logAudit(db, 'CREATE_COURSE', userId, `Registered new course: ${newCourse.code} - ${newCourse.title}`);
  }

  writeDB(db);
  res.status(201).json(newCourse);
});

// Delete a course
app.delete('/api/courses/:id', (req, res) => {
  const db = readDB();
  const { id } = req.params;
  const { userId } = req.query;

  if (!db.courses) {
    db.courses = [];
  }

  const courseIndex = db.courses.findIndex((c: any) => c.id === id);
  if (courseIndex === -1) {
    return res.status(404).json({ error: 'Course not found.' });
  }

  const course = db.courses[courseIndex];
  db.courses.splice(courseIndex, 1);

  if (userId) {
    logAudit(db, 'DELETE_COURSE', userId.toString(), `Deleted course: ${course.code} - ${course.title}`);
  }

  writeDB(db);
  res.json({ success: true });
});

// Get papers (with search & filtering)
app.get('/api/papers', (req, res) => {
  const db = readDB();
  const search = req.query.q?.toString().toLowerCase() || '';
  const tag = req.query.tag?.toString().toLowerCase() || '';
  const author = req.query.author?.toString().toLowerCase() || '';
  const startDate = req.query.startDate?.toString();
  const endDate = req.query.endDate?.toString();
  const contentQuery = req.query.contentQuery?.toString().toLowerCase() || '';
  const fileType = req.query.fileType?.toString().toLowerCase() || '';
  const assessmentType = req.query.assessmentType?.toString().toUpperCase() || '';
  
  let papers = db.papers;
  
  if (search) {
    papers = papers.filter(p => p.originalName.toLowerCase().includes(search) || p.tags.some((t: string) => t.toLowerCase().includes(search)));
  }
  
  if (tag) {
    papers = papers.filter(p => p.tags.some((t: string) => t.toLowerCase() === tag));
  }

  if (author) {
    papers = papers.filter(p => p.uploadedBy === author);
  }

  if (startDate) {
    const start = new Date(startDate).getTime();
    papers = papers.filter(p => new Date(p.createdAt).getTime() >= start);
  }

  if (endDate) {
    const end = new Date(endDate).getTime() + 86400000; // Include the end day
    papers = papers.filter(p => new Date(p.createdAt).getTime() <= end);
  }

  if (contentQuery) {
    papers = papers.filter(p => p.extractedText && p.extractedText.toLowerCase().includes(contentQuery));
  }

  if (fileType) {
    papers = papers.filter(p => {
      const ext = (p.fileType || path.extname(p.originalName).replace('.', '')).toLowerCase();
      return ext === fileType;
    });
  }

  if (assessmentType) {
    papers = papers.filter(p => (p.assessmentType || 'QUIZ').toUpperCase() === assessmentType);
  }
  
  // Exclude extracted text from response payload to save bandwidth
  const responsePapers = papers.map(p => {
    const { extractedText, ...rest } = p;
    return rest;
  });

  res.json(responsePapers);
});

// Get Audit Logs
app.get('/api/audit-logs', (req, res) => {
  const db = readDB();
  const { paperId } = req.query;
  let logs = db.auditLogs;
  if (paperId) {
    logs = logs.filter(log => log.paperId === paperId);
  }
  res.json(logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
});

// Get a single paper details (including extracted texts)
app.get('/api/papers/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const paper = db.papers.find(p => p.id === id);
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found' });
  }
  res.json(paper);
});

// Upload a new paper or version (supports question paper + marking scheme)
app.post('/api/papers', upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'markingScheme', maxCount: 1 }
]), async (req, res) => {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const file = files?.['file']?.[0];
  const markingSchemeFile = files?.['markingScheme']?.[0];

  if (!file) {
    return res.status(400).json({ error: 'No question paper file uploaded' });
  }
  
  const { userId, tags, paperId, assessmentType, assessmentSet, title, courseCode } = req.body;
  const parsedTags = tags ? JSON.parse(tags) : [];
  const type = assessmentType || 'QUIZ';
  const set = assessmentSet || 'Set A';
  
  let extractedText = '';
  try {
    const dataBuffer = fs.readFileSync(file.path);
    const data = await pdfParse(dataBuffer);
    extractedText = data.text;
  } catch (err) {
    console.error('Error parsing PDF', err);
  }

  let markingSchemeExtractedText = '';
  if (markingSchemeFile) {
    try {
      const dataBuffer = fs.readFileSync(markingSchemeFile.path);
      const data = await pdfParse(dataBuffer);
      markingSchemeExtractedText = data.text;
    } catch (err) {
      console.error('Error parsing marking scheme PDF', err);
    }
  }

  const db = readDB();
  
  if (paperId) {
    // Update existing paper (new version)
    const paper = db.papers.find(p => p.id === paperId);
    if (!paper) {
      return res.status(404).json({ error: 'Paper not found' });
    }
    
    const fileType = path.extname(file.originalname).replace('.', '').toLowerCase();
    
    paper.versions.push({
      id: uuidv4(),
      filename: file.filename,
      originalName: file.originalname,
      uploadedAt: new Date().toISOString(),
      uploadedBy: userId,
      tags: parsedTags,
      fileType,
      assessmentType: type,
      assessmentSet: set,
      markingSchemeFilename: markingSchemeFile?.filename,
      markingSchemeOriginalName: markingSchemeFile?.originalname,
      title: title || undefined,
      courseCode: courseCode || undefined
    });
    
    // Update main metadata to latest version
    paper.filename = file.filename;
    paper.originalName = file.originalname;
    paper.tags = parsedTags;
    paper.updatedAt = new Date().toISOString();
    paper.extractedText = extractedText;
    paper.fileType = fileType;
    paper.assessmentType = type;
    paper.assessmentSet = set;
    if (title) paper.title = title;
    if (courseCode) paper.courseCode = courseCode;
    if (markingSchemeFile) {
      paper.markingSchemeFilename = markingSchemeFile.filename;
      paper.markingSchemeOriginalName = markingSchemeFile.originalname;
      paper.markingSchemeExtractedText = markingSchemeExtractedText;
    }
    
    logAudit(db, 'UPDATE_PAPER_VERSION', userId, `Uploaded new version of paper: ${paper.originalName} (${type}, ${set})`, paper.id);
    writeDB(db);
    res.json(paper);
  } else {
    // New paper
    const fileType = path.extname(file.originalname).replace('.', '').toLowerCase();
    const newPaper = {
      id: uuidv4(),
      filename: file.filename,
      originalName: file.originalname,
      tags: parsedTags,
      uploadedBy: userId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      extractedText,
      fileType,
      assessmentType: type,
      assessmentSet: set,
      markingSchemeFilename: markingSchemeFile?.filename,
      markingSchemeOriginalName: markingSchemeFile?.originalname,
      markingSchemeExtractedText,
      title: title || undefined,
      courseCode: courseCode || undefined,
      versions: [
        {
          id: uuidv4(),
          filename: file.filename,
          originalName: file.originalname,
          uploadedAt: new Date().toISOString(),
          uploadedBy: userId,
          tags: parsedTags,
          fileType,
          assessmentType: type,
          assessmentSet: set,
          markingSchemeFilename: markingSchemeFile?.filename,
          markingSchemeOriginalName: markingSchemeFile?.originalname,
          title: title || undefined,
          courseCode: courseCode || undefined
        }
      ]
    };
    
    db.papers.push(newPaper);
    logAudit(db, 'UPLOAD_PAPER', userId, `Uploaded new paper: ${newPaper.originalName} (${type}, ${set})`, newPaper.id);
    writeDB(db);
    res.json(newPaper);
  }
});

// Download a paper or marking scheme
app.get('/api/papers/:id/download', (req, res) => {
  const { id } = req.params;
  const { userId, versionId, isMarkingScheme } = req.query;
  
  const db = readDB();
  const paper = db.papers.find(p => p.id === id);
  
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found' });
  }
  
  let targetVersion: any = paper;
  if (versionId) {
    const version = paper.versions.find((v: any) => v.id === versionId);
    if (version) {
      targetVersion = version;
    }
  }
  
  const isMarking = isMarkingScheme === 'true';
  const filename = isMarking ? targetVersion.markingSchemeFilename : targetVersion.filename;
  const originalName = isMarking ? targetVersion.markingSchemeOriginalName : targetVersion.originalName;
  
  if (!filename) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  const filePath = path.join(UPLOADS_DIR, filename);
  
  if (fs.existsSync(filePath)) {
    logAudit(db, 'DOWNLOAD_PAPER', userId?.toString() || 'unknown', `Downloaded ${isMarking ? 'marking scheme for ' : ''}paper: ${originalName}`, paper.id);
    writeDB(db);
    res.download(filePath, originalName);
  } else {
    res.status(404).json({ error: 'File not found on disk' });
  }
});

// View a paper or marking scheme inline in the browser
app.get('/api/papers/:id/view', (req, res) => {
  const { id } = req.params;
  const { userId, versionId, isMarkingScheme } = req.query;
  
  const db = readDB();
  const paper = db.papers.find(p => p.id === id);
  
  if (!paper) {
    return res.status(404).json({ error: 'Paper not found' });
  }
  
  let targetVersion: any = paper;
  if (versionId) {
    const version = paper.versions.find((v: any) => v.id === versionId);
    if (version) {
      targetVersion = version;
    }
  }
  
  const isMarking = isMarkingScheme === 'true';
  const filename = isMarking ? targetVersion.markingSchemeFilename : targetVersion.filename;
  const originalName = isMarking ? targetVersion.markingSchemeOriginalName : targetVersion.originalName;
  
  if (!filename) {
    return res.status(404).json({ error: 'File not found' });
  }
  
  const filePath = path.join(UPLOADS_DIR, filename);
  
  if (fs.existsSync(filePath)) {
    logAudit(db, 'VIEW_PAPER', userId?.toString() || 'unknown', `Viewed inline ${isMarking ? 'marking scheme for ' : ''}paper: ${originalName}`, paper.id);
    writeDB(db);
    
    const ext = path.extname(originalName).toLowerCase();
    let contentType = 'application/octet-stream';
    if (ext === '.pdf') {
      contentType = 'application/pdf';
    } else if (ext === '.txt') {
      contentType = 'text/plain';
    } else if (ext === '.png') {
      contentType = 'image/png';
    } else if (ext === '.jpg' || ext === '.jpeg') {
      contentType = 'image/jpeg';
    }
    
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(originalName)}"`);
    res.sendFile(filePath);
  } else {
    res.status(404).json({ error: 'File not found on disk' });
  }
});

// Delete a paper
app.delete('/api/papers/:id', (req, res) => {
  const { id } = req.params;
  const { userId } = req.query;

  const db = readDB();
  const paperIndex = db.papers.findIndex(p => p.id === id);

  if (paperIndex === -1) {
    return res.status(404).json({ error: 'Paper not found' });
  }

  const paper = db.papers[paperIndex];
  db.papers.splice(paperIndex, 1);

  logAudit(db, 'DELETE_PAPER', userId?.toString() || 'unknown', `Deleted paper: ${paper.originalName}`, paper.id);
  writeDB(db);

  res.json({ success: true });
});

// Revert to a previous version
app.post('/api/papers/:id/revert', (req, res) => {
  const { id } = req.params;
  const { userId, versionId } = req.body;

  const db = readDB();
  const paper = db.papers.find(p => p.id === id);

  if (!paper) {
    return res.status(404).json({ error: 'Paper not found' });
  }

  const version = paper.versions.find((v: any) => v.id === versionId);
  if (!version) {
    return res.status(404).json({ error: 'Version not found' });
  }

  // Create a new version that is a copy of the reverted version
  const newVersion = {
    id: uuidv4(),
    filename: version.filename,
    originalName: version.originalName,
    uploadedAt: new Date().toISOString(),
    uploadedBy: userId,
    tags: version.tags
  };

  paper.versions.push(newVersion);
  paper.filename = newVersion.filename;
  paper.originalName = newVersion.originalName;
  paper.tags = newVersion.tags;
  paper.updatedAt = new Date().toISOString();
  
  // For extractedText, ideally we should re-parse or store per-version,
  // but for simplicity, we can try reading it again if file exists.
  try {
    const dataBuffer = fs.readFileSync(path.join(UPLOADS_DIR, paper.filename));
    // Since this is sync, we can't await pdfParse here directly inside a sync flow easily,
    // let's just clear it or let it remain the same for now.
  } catch (err) {}

  logAudit(db, 'REVERT_PAPER_VERSION', userId?.toString() || 'unknown', `Reverted paper: ${paper.originalName} to an older version`, paper.id);
  writeDB(db);

  res.json(paper);
});

// Update user role
app.put('/api/users/:id/role', (req, res) => {
  const { id } = req.params;
  const { role, userId } = req.body;
  const db = readDB();
  const targetUser = db.users.find(u => u.id === id);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found' });
  }
  const oldRole = targetUser.role;
  targetUser.role = role;
  logAudit(db, 'CHANGE_USER_ROLE', userId, `Changed role of user ${targetUser.name} from ${oldRole} to ${role}`);
  writeDB(db);
  res.json(targetUser);
});

// Update user profile (name, email, password)
app.put('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const { name, email, password } = req.body;
  const db = readDB();
  const targetUser = db.users.find(u => u.id === id);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found' });
  }

  // If email is being changed, check if it already exists for another user
  if (email && email.toLowerCase() !== targetUser.email.toLowerCase()) {
    const emailConflict = db.users.some(u => u.id !== id && u.email.toLowerCase() === email.toLowerCase());
    if (emailConflict) {
      return res.status(400).json({ error: `The email address "${email}" is already in use by another user.` });
    }
  }

  const updatedFields = [];
  if (name) {
    targetUser.name = name;
    updatedFields.push('name');
  }
  if (email) {
    targetUser.email = email;
    updatedFields.push('email');
  }
  if (password) {
    targetUser.password = password;
    updatedFields.push('password');
  }

  logAudit(db, 'UPDATE_PROFILE', id, `Updated profile fields (${updatedFields.join(', ')}) for user ${targetUser.name}`);
  writeDB(db);
  res.json(targetUser);
});

// Get all invitations
app.get('/api/invitations', (req, res) => {
  const db = readDB();
  res.json(db.invitations || []);
});

// Get sent mock emails
app.get('/api/invitations/emails', (req, res) => {
  const db = readDB();
  res.json(db.emails || []);
});

// Create a new invitation and pre-register user
app.post('/api/invitations', (req, res) => {
  const { name, userId } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }
  const db = readDB();
  const { invitation, emailLog } = InvitationService.createInvitation(name, userId, db);
  logAudit(db, 'CREATE_INVITATION', userId, `Created secure invitation and user account for ${name}`);
  writeDB(db);
  res.json(invitation);
});

// Get single invitation details (with verification check)
app.get('/api/invitations/:token', (req, res) => {
  const { token } = req.params;
  const db = readDB();
  const verification = InvitationService.verifyInvitation(token, db);
  if (!verification.valid) {
    return res.status(400).json({ error: verification.error });
  }
  res.json(verification.invitation);
});

// Login with Email & Password
app.post('/api/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const db = readDB();
  const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  res.json({ success: true, user });
});

// Accept invitation (first-time activation and profile setup)
app.post('/api/invitations/:token/accept', (req, res) => {
  const { token } = req.params;
  const { name, email, password } = req.body;
  if (!password) {
    return res.status(400).json({ error: 'Password is required to set up your profile.' });
  }
  const db = readDB();
  const result = InvitationService.acceptInvitation(token, name, email, password, db);
  if (!result.success) {
    return res.status(400).json({ error: result.error });
  }
  logAudit(db, 'ACCEPT_INVITATION', result.user!.id, `User ${result.user!.name} accepted invitation, updated profile and joined as lecturer`);
  writeDB(db);
  res.json({ success: true, user: result.user });
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
