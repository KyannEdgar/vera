import * as cdk from 'aws-cdk-lib';
import * as fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export interface StageConfig {
  stageName: 'dev' | 'prod';
  removalPolicy: cdk.RemovalPolicy;
  pointInTimeRecovery: boolean;
  alertFromEmail: string;
  sendRealEmails?: boolean;
  dashboardUrl?: string;
  googleClientId?: string;
  googleOAuthSecretName?: string;
  callbackUrls: string[];
  logoutUrls: string[];
}

function loadLocalEnv(): Record<string, string> {
  const result: Record<string, string> = {};
  try {
    const envPath = fileURLToPath(new URL('../../.env', import.meta.url));
    if (!fs.existsSync(envPath)) return result;
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        val.length >= 2 &&
        ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
      ) {
        val = val.slice(1, -1);
      }
      if (key) result[key] = val;
    }
  } catch {
    // Ignore missing or unreadable .env
  }
  return result;
}

export const getStageConfig = (app: cdk.App): StageConfig => {
  const envFile = loadLocalEnv();
  const stage = (app.node.tryGetContext('stage') as 'dev' | 'prod') || 'dev';
  const googleClientId =
    process.env.GOOGLE_CLIENT_ID ||
    envFile.GOOGLE_CLIENT_ID ||
    (app.node.tryGetContext('googleClientId') as string | undefined);
  const googleOAuthSecretName =
    process.env.GOOGLE_OAUTH_SECRET_NAME ||
    envFile.GOOGLE_OAUTH_SECRET_NAME ||
    (app.node.tryGetContext('googleOAuthSecretName') as string | undefined) ||
    (googleClientId ? `vera/${stage}/google-oauth` : undefined);

  const rawSendReal = process.env.SEND_REAL_EMAILS ?? envFile.SEND_REAL_EMAILS;
  const sendRealEmails = rawSendReal !== 'false';

  if (stage === 'prod') {
    return {
      stageName: 'prod',
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      pointInTimeRecovery: true,
      alertFromEmail:
        process.env.ALERT_FROM_EMAIL || envFile.ALERT_FROM_EMAIL || 'alerts@vera.kianabustan.com',
      sendRealEmails: true,
      dashboardUrl:
        process.env.DASHBOARD_URL || envFile.DASHBOARD_URL || 'https://vera-mu-one.vercel.app',
      googleClientId,
      googleOAuthSecretName,
      callbackUrls: [
        'https://vera-mu-one.vercel.app/auth/callback',
        'https://vera-mu-one.vercel.app/api/auth/callback/cognito',
        'https://vera.dev/auth/callback',
        'https://vera.dev/api/auth/callback/cognito',
      ],
      logoutUrls: [
        'https://vera-mu-one.vercel.app',
        'https://vera-mu-one.vercel.app/',
        'https://vera.dev',
        'https://vera.dev/',
      ],
    };
  }

  // Note: `dev` is currently the live hosted environment (`vera-mu-one.vercel.app`),
  // so PITR and RETAIN are enabled to prevent accidental data loss on CDK redeploys.
  return {
    stageName: 'dev',
    removalPolicy: cdk.RemovalPolicy.RETAIN,
    pointInTimeRecovery: true,
    alertFromEmail:
      process.env.ALERT_FROM_EMAIL || envFile.ALERT_FROM_EMAIL || 'alerts@vera.kianabustan.com',
    sendRealEmails,
    dashboardUrl:
      process.env.DASHBOARD_URL || envFile.DASHBOARD_URL || 'https://vera-mu-one.vercel.app',
    googleClientId,
    googleOAuthSecretName,
    callbackUrls: [
      'http://localhost:3000/auth/callback',
      'http://localhost:3000/api/auth/callback/cognito',
      'https://vera-mu-one.vercel.app/auth/callback',
      'https://vera-git-feat-vera-email-domain-and-ui-updates-keva1.vercel.app/auth/callback',
    ],
    logoutUrls: [
      'http://localhost:3000',
      'http://localhost:3000/',
      'https://vera-mu-one.vercel.app',
      'https://vera-mu-one.vercel.app/',
      'https://vera-git-feat-vera-email-domain-and-ui-updates-keva1.vercel.app',
    ],
  };
};
