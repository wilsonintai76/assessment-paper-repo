import { v4 as uuidv4 } from 'uuid';
import { Invitation, User, MockEmail } from '../types';

export class InvitationService {
  /**
   * Generates a cryptographically secure-like unique registration token.
   */
  public static generateToken(): string {
    return uuidv4();
  }

  /**
   * Creates a new secure invitation, sets an expiry of 24 hours, and triggers a mock email dispatch.
   */
  public static createInvitation(
    name: string,
    actorUserId: string,
    db: any
  ): { invitation: Invitation; emailLog: MockEmail } {
    const token = this.generateToken();
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + 24 * 60 * 60 * 1000); // 24 hours later
    const tempEmail = `pending-${token}@corevault.edu`;

    const invitation: Invitation = {
      id: token,
      name,
      email: tempEmail,
      status: 'pending',
      createdAt: createdAt.toISOString(),
      expiresAt: expiresAt.toISOString()
    };

    if (!db.invitations) {
      db.invitations = [];
    }
    db.invitations.push(invitation);

    // Create the user immediately and tie to the token!
    const newUser: User = {
      id: uuidv4(),
      name,
      email: tempEmail,
      role: 'lecturer',
      password: 'password123'
    };

    if (!db.users) {
      db.users = [];
    }
    db.users.push(newUser);

    // Generate and send mock email notification
    const emailLog = this.sendMockEmailNotification(invitation);
    if (!db.emails) {
      db.emails = [];
    }
    db.emails.push(emailLog);

    return { invitation, emailLog };
  }

  /**
   * Dispatches a mock email notification, simulating an SMTP mailer.
   * Prints the secure dispatch payload to the console and returns a searchable log.
   */
  private static sendMockEmailNotification(invitation: Invitation): MockEmail {
    const directUrl = `${process.env.APP_URL || 'http://localhost:3000'}/#invite=${invitation.id}`;
    const subject = `📥 Secure Invitation to Join CoreVault as Lecturer`;
    
    const body = `
Dear ${invitation.name},

You have been invited by a Course Coordinator to join the CoreVault Academic Assessment Repository as a Lecturer.

This invitation allows you to securely register, view, and download confidential assessment materials.

----------------------------------------------------------------------
🔑 YOUR SECURE ACCESS INSTRUCTIONS:
----------------------------------------------------------------------
1. Direct Signup Link:
   ${directUrl}

2. Single-Use Invitation Token:
   ${invitation.id}

* Note: This invitation is secure, unique to your email (${invitation.email}), and will expire on ${new Date(invitation.expiresAt!).toLocaleString()}.
----------------------------------------------------------------------

If you did not request this invitation, please contact your university department administrator immediately.

Best regards,
CoreVault Automated Security System
    `.trim();

    // Log the simulated email send to server terminal
    console.log('\n============================================================');
    console.log('📬 [MOCK EMAIL SYSTEM] DISPATCHING EMAIL...');
    console.log(`To: ${invitation.email}`);
    console.log(`Subject: ${subject}`);
    console.log('------------------------------------------------------------');
    console.log(body);
    console.log('============================================================\n');

    return {
      id: uuidv4(),
      to: invitation.email,
      subject,
      body,
      sentAt: new Date().toISOString(),
      invitationId: invitation.id
    };
  }

  /**
   * Verifies if a token is valid, exists, and is not expired.
   */
  public static verifyInvitation(token: string, db: any): { valid: boolean; error?: string; invitation?: Invitation } {
    const invitations: Invitation[] = db.invitations || [];
    const invitation = invitations.find((i) => i.id === token);

    if (!invitation) {
      return { valid: false, error: 'Invitation code is invalid or does not exist.' };
    }

    if (invitation.status === 'accepted') {
      return { valid: false, error: 'This invitation has already been accepted.' };
    }

    if (invitation.expiresAt && new Date(invitation.expiresAt).getTime() < Date.now()) {
      return { valid: false, error: 'This invitation code has expired.' };
    }

    return { valid: true, invitation };
  }

  /**
   * Processes the acceptance of an invitation, creating the lecturer user with custom name, email, and password.
   */
  public static acceptInvitation(
    token: string,
    customName: string | undefined,
    customEmail: string | undefined,
    password: string,
    db: any
  ): { success: boolean; user?: User; error?: string } {
    const verification = this.verifyInvitation(token, db);
    if (!verification.valid || !verification.invitation) {
      return { success: false, error: verification.error };
    }

    const invite = verification.invitation;
    const finalEmail = (customEmail && customEmail.trim()) || invite.email;

    // Check if user already exists with this email (excluding the pending one for this token)
    const tempEmail = `pending-${token}@corevault.edu`.toLowerCase();
    const users: User[] = db.users || [];
    if (users.some((u) => u.email.toLowerCase() === finalEmail.toLowerCase() && u.email.toLowerCase() !== tempEmail)) {
      return { success: false, error: `A user with the email address "${finalEmail}" already exists.` };
    }

    invite.status = 'accepted';
    invite.acceptedAt = new Date().toISOString();
    invite.email = finalEmail; // Update invitation with final email

    // Check if pre-created user exists
    const preCreatedUser = users.find((u) => u.email.toLowerCase() === tempEmail);
    if (preCreatedUser) {
      preCreatedUser.name = (customName && customName.trim()) || invite.name;
      preCreatedUser.email = finalEmail;
      preCreatedUser.password = password;
      return { success: true, user: preCreatedUser };
    }

    // Fallback: create new user if pre-created user doesn't exist
    const newUser: User = {
      id: uuidv4(),
      name: (customName && customName.trim()) || invite.name,
      email: finalEmail,
      role: 'lecturer',
      password: password
    };

    if (!db.users) {
      db.users = [];
    }
    db.users.push(newUser);

    return { success: true, user: newUser };
  }
}
