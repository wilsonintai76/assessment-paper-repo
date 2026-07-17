// ============================================================
// Invitation Service — token generation, verification, acceptance
// ============================================================

import type { Invitation } from '../../shared/types';

export class InvitationService {
  static generateToken(): string {
    return crypto.randomUUID();
  }

  static createInvitation(name: string): Invitation {
    const token = this.generateToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    return {
      id: token,
      name,
      email: '',
      status: 'pending',
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };
  }

  static verifyInvitationFromDB(invitation: Invitation): { valid: boolean; error?: string } {
    if (invitation.status === 'accepted') {
      return { valid: false, error: 'This invitation has already been accepted.' };
    }
    if (invitation.expiresAt) {
      const now = new Date().getTime();
      const expires = new Date(invitation.expiresAt).getTime();
      if (now > expires) {
        return { valid: false, error: 'This invitation has expired (valid for 24 hours).' };
      }
    }
    return { valid: true };
  }
}
