// Re-export all types from the shared module (single source of truth)
export type {
  User,
  Course,
  Invitation,
  MockEmail,
  PaperVersion,
  Paper,
  AuditLog,
  AssessmentType,
  PaperSearchParams,
  LoginRequest,
  LoginResponse,
  CreateCourseRequest,
  UpdateUserRoleRequest,
  UpdateProfileRequest,
  CreateInvitationRequest,
  AcceptInvitationRequest,
  AcceptInvitationResponse,
  RevertVersionRequest,
  DeleteRequest,
} from '../shared/types';

