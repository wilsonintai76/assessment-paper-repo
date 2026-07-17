// ============================================================
// Shared types for Hono RPC — used by both worker and frontend
// ============================================================

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'coordinator' | 'lecturer';
  password?: string;
}

export interface Course {
  id: string;
  code: string;
  title: string;
  createdAt: string;
}

export interface Invitation {
  id: string; // token
  name: string;
  email: string;
  status: 'pending' | 'accepted';
  createdAt: string;
  acceptedAt?: string;
  expiresAt?: string;
}

export interface MockEmail {
  id: string;
  to: string;
  subject: string;
  body: string;
  sentAt: string;
  invitationId: string;
}

export interface PaperVersion {
  id: string;
  filename: string;
  originalName: string;
  uploadedAt: string;
  uploadedBy: string;
  tags: string[];
  assessmentType: AssessmentType;
  assessmentSet: string;
  markingSchemeFilename?: string;
  markingSchemeOriginalName?: string;
  title?: string;
  courseCode?: string;
}

export interface Paper {
  id: string;
  filename: string;
  originalName: string;
  tags: string[];
  uploadedBy: string;
  createdAt: string;
  updatedAt: string;
  extractedText?: string;
  fileType: string;
  assessmentType: AssessmentType;
  assessmentSet: string;
  markingSchemeFilename?: string;
  markingSchemeOriginalName?: string;
  markingSchemeExtractedText?: string;
  title?: string;
  courseCode?: string;
  versions: PaperVersion[];
}

export interface AuditLog {
  id: string;
  action: string;
  userId: string;
  details: string;
  paperId?: string;
  timestamp: string;
}

export type AssessmentType = 'QUIZ' | 'TEST' | 'ASSIGNMENT' | 'CASE STUDY' | 'PRESENTATION';

export interface PaperSearchParams {
  query?: string;
  tag?: string;
  author?: string;
  startDate?: string;
  endDate?: string;
  contentQuery?: string;
  fileType?: string;
  assessmentType?: string;
}

// ---------- API Request / Response types ----------

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  user: User;
}

export interface CreateCourseRequest {
  code: string;
  title: string;
  userId?: string;
}

export interface UpdateCourseRequest {
  code?: string;
  title?: string;
  userId?: string;
}

export interface UpdateUserRoleRequest {
  role: 'coordinator' | 'lecturer';
  userId: string;
}

export interface UpdateProfileRequest {
  name?: string;
  email?: string;
  password?: string;
}

export interface CreateInvitationRequest {
  name: string;
  userId: string;
}

export interface AcceptInvitationRequest {
  name: string;
  email: string;
  password: string;
}

export interface AcceptInvitationResponse {
  success: boolean;
  user: User;
}

export interface RevertVersionRequest {
  userId: string;
  versionId: string;
}

export interface DeleteRequest {
  userId: string;
}
