// ============================================================
// Hono RPC Client — Type-safe API client for the frontend
// Uses Hono's RPC client with AppType from the worker
// ============================================================

import { hc } from 'hono/client';
import type { AppType } from '../../worker/index';
import type {
  Paper,
  PaperSearchParams,
  User,
  Course,
  Invitation,
  MockEmail,
  AuditLog,
} from '../../shared/types';

// Create a typed Hono RPC client
// In development, Vite proxies /api to the wrangler dev server
// In production, the worker serves both API and static assets
const client = hc<AppType>('/');

export const api = {
  // ---------- Auth ----------
  login: async (email: string, password: string) => {
    const res = await client.api.login.$post({ json: { email, password } });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Invalid credentials');
    }
    return res.json();
  },

  // ---------- Users ----------
  getUsers: async (): Promise<User[]> => {
    const res = await client.api.users.$get();
    return res.json() as Promise<User[]>;
  },

  changeUserRole: async (userIdToChange: string, role: 'coordinator' | 'lecturer', actorUserId: string): Promise<User> => {
    const res = await client.api.users[':id'].role.$put({
      param: { id: userIdToChange },
      json: { role, userId: actorUserId },
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json() as Promise<User>;
  },

  updateProfile: async (userId: string, name: string, email: string, password?: string): Promise<User> => {
    const res = await client.api.users[':id'].$put({
      param: { id: userId },
      json: { name, email, password },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to update profile');
    }
    return res.json() as Promise<User>;
  },

  // ---------- Invitations ----------
  getInvitations: async (): Promise<Invitation[]> => {
    const res = await client.api.invitations.$get();
    return res.json() as Promise<Invitation[]>;
  },

  getMockEmails: async (): Promise<MockEmail[]> => {
    const res = await client.api.invitations.emails.$get();
    return res.json() as Promise<MockEmail[]>;
  },

  createInvitation: async (name: string, actorUserId: string): Promise<Invitation> => {
    const res = await client.api.invitations.$post({
      json: { name, userId: actorUserId },
    });
    if (!res.ok) {
      const errText = await res.text();
      let errMsg = errText;
      try {
        const parsed = JSON.parse(errText);
        errMsg = parsed.error || errMsg;
      } catch {}
      throw new Error(errMsg);
    }
    return res.json() as Promise<Invitation>;
  },

  getInvitation: async (token: string): Promise<Invitation> => {
    const res = await client.api.invitations[':token'].$get({
      param: { token },
    });
    if (!res.ok) throw new Error('Invitation code not found or expired.');
    return res.json() as Promise<Invitation>;
  },

  acceptInvitation: async (token: string, name: string, email: string, password: string) => {
    const res = await client.api.invitations[':token'].accept.$post({
      param: { token },
      json: { name, email, password },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to accept invitation');
    }
    return res.json();
  },

  deleteInvitation: async (invitationId: string, userId: string): Promise<void> => {
    const res = await client.api.invitations[':id'].$delete({
      param: { id: invitationId },
      query: { userId },
    });
    if (!res.ok) throw new Error(await res.text());
  },

  deleteMockEmail: async (emailId: string, userId: string): Promise<void> => {
    const res = await client.api.invitations.emails[':id'].$delete({
      param: { id: emailId },
      query: { userId },
    });
    if (!res.ok) throw new Error(await res.text());
  },

  // ---------- Papers ----------
  getPapers: async (params?: PaperSearchParams): Promise<Paper[]> => {
    const searchParams: Record<string, string> = {};
    if (params?.query) searchParams.q = params.query;
    if (params?.tag) searchParams.tag = params.tag;
    if (params?.author) searchParams.author = params.author;
    if (params?.startDate) searchParams.startDate = params.startDate;
    if (params?.endDate) searchParams.endDate = params.endDate;
    if (params?.contentQuery) searchParams.contentQuery = params.contentQuery;
    if (params?.fileType) searchParams.fileType = params.fileType;
    if (params?.assessmentType) searchParams.assessmentType = params.assessmentType;

    const res = await client.api.papers.$get({ query: searchParams });
    return res.json() as Promise<Paper[]>;
  },

  getAuditLogs: async (paperId?: string): Promise<AuditLog[]> => {
    const res = await client.api['audit-logs'].$get({
      query: paperId ? { paperId } : {},
    });
    return res.json() as Promise<AuditLog[]>;
  },

  getPaperDetails: async (paperId: string): Promise<Paper> => {
    const res = await client.api.papers[':id'].$get({
      param: { id: paperId },
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json() as Promise<Paper>;
  },

  uploadPaper: async (
    file: File,
    userId: string,
    tags: string[],
    paperId?: string,
    assessmentType?: 'QUIZ' | 'TEST' | 'ASSIGNMENT' | 'CASE STUDY' | 'PRESENTATION',
    assessmentSet?: string,
    markingScheme?: File,
    onProgress?: (percent: number) => void,
    title?: string,
    courseCode?: string,
  ): Promise<Paper> => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('userId', userId);
    formData.append('tags', JSON.stringify(tags));
    if (paperId) formData.append('paperId', paperId);
    if (assessmentType) formData.append('assessmentType', assessmentType);
    if (assessmentSet) formData.append('assessmentSet', assessmentSet);
    if (markingScheme) formData.append('markingScheme', markingScheme);
    if (title) formData.append('title', title);
    if (courseCode) formData.append('courseCode', courseCode);

    // Use raw fetch for upload with progress tracking
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/papers');

      if (onProgress && xhr.upload) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percentComplete = Math.round((event.loaded / event.total) * 100);
            onProgress(percentComplete);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText));
          } catch {
            reject(new Error('Invalid response from server'));
          }
        } else {
          reject(new Error(xhr.responseText || `Upload failed with status ${xhr.status}`));
        }
      };

      xhr.onerror = () => reject(new Error('Network error during upload'));
      xhr.send(formData);
    });
  },

  downloadPaper: (paperId: string, userId: string, versionId?: string, isMarkingScheme?: boolean) => {
    const params = new URLSearchParams({ userId });
    if (versionId) params.append('versionId', versionId);
    if (isMarkingScheme) params.append('isMarkingScheme', 'true');
    window.location.href = `/api/papers/${paperId}/download?${params.toString()}`;
  },

  getPaperViewUrl: (paperId: string, userId: string, versionId?: string, isMarkingScheme?: boolean): string => {
    const params = new URLSearchParams({ userId });
    if (versionId) params.append('versionId', versionId);
    if (isMarkingScheme) params.append('isMarkingScheme', 'true');
    return `/api/papers/${paperId}/view?${params.toString()}`;
  },

  deletePaper: async (paperId: string, userId: string): Promise<void> => {
    const res = await client.api.papers[':id'].$delete({
      param: { id: paperId },
      query: { userId },
    });
    if (!res.ok) throw new Error(await res.text());
  },

  revertVersion: async (paperId: string, versionId: string, userId: string): Promise<Paper> => {
    const res = await client.api.papers[':id'].revert.$post({
      param: { id: paperId },
      json: { versionId, userId },
    });
    if (!res.ok) throw new Error(await res.text());
    return res.json() as Promise<Paper>;
  },

  // ---------- Courses ----------
  getCourses: async (): Promise<Course[]> => {
    const res = await client.api.courses.$get();
    return res.json() as Promise<Course[]>;
  },

  createCourse: async (code: string, title: string, userId?: string): Promise<Course> => {
    const res = await client.api.courses.$post({
      json: { code, title, userId },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to register course');
    }
    return res.json() as Promise<Course>;
  },

  updateCourse: async (courseId: string, code: string, title: string, userId?: string): Promise<Course> => {
    const res = await client.api.courses[':id'].$put({
      param: { id: courseId },
      json: { code, title, userId },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to update course');
    }
    return res.json() as Promise<Course>;
  },

  deleteCourse: async (courseId: string, userId: string): Promise<void> => {
    const res = await client.api.courses[':id'].$delete({
      param: { id: courseId },
      query: { userId },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to delete course');
    }
  },

  // ---------- Users (admin) ----------
  deleteUser: async (userId: string, actorId: string): Promise<void> => {
    const res = await client.api.users[':id'].$delete({
      param: { id: userId },
      query: { actorId },
    });
    if (!res.ok) {
      const err = await res.json() as { error?: string };
      throw new Error(err.error || 'Failed to delete user');
    }
  },
};

export type { PaperSearchParams };

