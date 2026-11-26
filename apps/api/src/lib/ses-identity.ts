import {
  CreateEmailIdentityCommand,
  GetAccountCommand,
  GetEmailIdentityCommand,
  type SESv2Client,
} from '@aws-sdk/client-sesv2';
import { logger } from './logger.js';

export interface EmailVerificationInfo {
  sandboxMode: boolean;
  verified: boolean;
  status: string;
}

export interface VerifyEmailResult extends EmailVerificationInfo {
  email: string;
  verificationSent: boolean;
  message: string;
}

function isNotFoundError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; Code?: string };
  return e.name === 'NotFoundException' || e.Code === 'NotFoundException';
}

function isAlreadyExistsError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; Code?: string };
  return e.name === 'AlreadyExistsException' || e.Code === 'AlreadyExistsException';
}

/**
 * Inspects AWS SES Sandbox state (`ProductionAccessEnabled`) and email identity verification status.
 */
export async function getEmailVerificationInfo(
  sesClient: SESv2Client,
  email?: string
): Promise<EmailVerificationInfo> {
  let sandboxMode = true;
  try {
    const account = await sesClient.send(new GetAccountCommand({}));
    sandboxMode = account?.ProductionAccessEnabled !== true;
  } catch (err) {
    logger.warn('Failed to inspect SES account sandbox state', { err });
    return {
      sandboxMode: true,
      verified: false,
      status: 'UNKNOWN',
    };
  }

  if (!email) {
    return {
      sandboxMode,
      verified: !sandboxMode,
      status: sandboxMode ? 'NOT_STARTED' : 'PRODUCTION',
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  try {
    const identity = await sesClient.send(
      new GetEmailIdentityCommand({ EmailIdentity: normalizedEmail })
    );
    const rawStatus = identity?.VerificationStatus ?? 'NOT_STARTED';
    const identityVerified =
      identity?.VerifiedForSendingStatus === true || rawStatus === 'SUCCESS';

    return {
      sandboxMode,
      verified: !sandboxMode || identityVerified,
      status: rawStatus,
    };
  } catch (err) {
    if (isNotFoundError(err)) {
      return {
        sandboxMode,
        verified: !sandboxMode,
        status: 'NOT_STARTED',
      };
    }
    logger.warn('Failed to inspect SES email identity status', { err, email: normalizedEmail });
    return {
      sandboxMode,
      verified: !sandboxMode,
      status: sandboxMode ? 'UNKNOWN' : 'PRODUCTION',
    };
  }
}

/**
 * Triggers AWS SES email identity creation so SES sends a verification link when needed.
 */
export async function requestEmailIdentityVerification(
  sesClient: SESv2Client,
  email: string
): Promise<VerifyEmailResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const current = await getEmailVerificationInfo(sesClient, normalizedEmail);

  if (current.verified) {
    return {
      email: normalizedEmail,
      ...current,
      verificationSent: false,
      message: current.sandboxMode
        ? `${normalizedEmail} is already verified in AWS SES.`
        : 'AWS SES Production access is enabled; verification is not required.',
    };
  }

  try {
    const created = await sesClient.send(
      new CreateEmailIdentityCommand({ EmailIdentity: normalizedEmail })
    );
    const verified = created?.VerifiedForSendingStatus === true;
    const status = verified ? 'SUCCESS' : 'PENDING';

    return {
      email: normalizedEmail,
      sandboxMode: current.sandboxMode,
      verified: !current.sandboxMode || verified,
      status,
      verificationSent: !verified,
      message: `Verification email sent to ${normalizedEmail}. Open the link in your inbox, then click Refresh Status.`,
    };
  } catch (err) {
    if (isAlreadyExistsError(err)) {
      return {
        email: normalizedEmail,
        sandboxMode: current.sandboxMode,
        verified: false,
        status: current.status === 'NOT_STARTED' ? 'PENDING' : current.status,
        verificationSent: false,
        message: `Verification for ${normalizedEmail} is already pending. Please check your inbox and spam folder for the AWS SES email.`,
      };
    }
    throw err;
  }
}

/**
 * Best-effort, non-blocking SES verification request for custom alert emails in Sandbox mode.
 */
export async function ensureSandboxEmailsVerificationRequested(
  sesClient: SESv2Client,
  emails: string[]
): Promise<void> {
  const uniqueEmails = [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))];
  if (uniqueEmails.length === 0) return;

  try {
    const accountInfo = await getEmailVerificationInfo(sesClient);
    if (!accountInfo.sandboxMode) return;

    await Promise.all(
      uniqueEmails.map(async (email) => {
        try {
          const status = await getEmailVerificationInfo(sesClient, email);
          if (!status.verified && status.status === 'NOT_STARTED') {
            await requestEmailIdentityVerification(sesClient, email);
          }
        } catch (err) {
          logger.warn('Non-blocking SES verification trigger failed for email', { err, email });
        }
      })
    );
  } catch (err) {
    logger.warn('Non-blocking SES sandbox check failed', { err });
  }
}
