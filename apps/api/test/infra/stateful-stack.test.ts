import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { StatefulStack } from '../../infra/stacks/stateful-stack.js';
import { getStageConfig } from '../../infra/config/stage-config.js';

describe('StatefulStack IaC Unit Tests', () => {
  const app = new cdk.App();
  const stack = new StatefulStack(app, 'TestStatefulStack', {
    config: {
      stageName: 'dev',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      pointInTimeRecovery: false,
      alertFromEmail: 'test@vera.dev',
      callbackUrls: ['http://localhost:3000/api/auth/callback/cognito'],
      logoutUrls: ['http://localhost:3000'],
    },
  });

  const template = Template.fromStack(stack);

  it('provisions DynamoDB Table with On-Demand billing and TTL', () => {
    template.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      BillingMode: 'PAY_PER_REQUEST',
      TimeToLiveSpecification: {
        AttributeName: 'ttl',
        Enabled: true,
      },
    });
  });

  it('provisions SQS Alert Queue with Dead-Letter Queue (maxReceiveCount = 3)', () => {
    template.hasResourceProperties('AWS::SQS::Queue', {
      VisibilityTimeout: 90,
      RedrivePolicy: Match.objectLike({
        maxReceiveCount: 3,
      }),
    });
  });

  it('provisions Cognito User Pool with email sign-in alias', () => {
    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UsernameAttributes: ['email'],
      AutoVerifiedAttributes: ['email'],
    });
  });

  it('provisions Cognito Hosted UI Domain for OAuth2 / Google Sign-In', () => {
    template.hasResourceProperties('AWS::Cognito::UserPoolDomain', {
      Domain: Match.stringLikeRegexp('vera-auth-dev-.*'),
    });
  });

  it('provisions User Pool Client with OAuth authorization code grant', () => {
    template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
      AllowedOAuthFlows: ['code'],
      AllowedOAuthScopes: Match.arrayWith(['openid', 'email', 'profile']),
      CallbackURLs: Match.arrayWith(['http://localhost:3000/api/auth/callback/cognito']),
    });
  });

  it('provisions Google Identity Provider using AWS Secrets Manager without plaintext secrets', () => {
    const googleApp = new cdk.App();
    const googleStack = new StatefulStack(googleApp, 'TestGoogleStatefulStack', {
      config: {
        stageName: 'dev',
        removalPolicy: cdk.RemovalPolicy.DESTROY,
        pointInTimeRecovery: false,
        alertFromEmail: 'test@vera.dev',
        googleClientId: 'mock-google-client-id.apps.googleusercontent.com',
        googleOAuthSecretName: 'vera/dev/google-oauth',
        callbackUrls: ['http://localhost:3000/api/auth/callback/cognito'],
        logoutUrls: ['http://localhost:3000'],
      },
    });

    const googleTemplate = Template.fromStack(googleStack);
    googleTemplate.hasResourceProperties('AWS::Cognito::UserPoolIdentityProvider', {
      ProviderName: 'Google',
      ProviderType: 'Google',
      ProviderDetails: Match.objectLike({
        client_id: 'mock-google-client-id.apps.googleusercontent.com',
        client_secret: Match.stringLikeRegexp(
          '\\{\\{resolve:secretsmanager:vera/dev/google-oauth:SecretString:clientSecret.*\\}\\}'
        ),
      }),
    });
    expect(JSON.stringify(googleTemplate.toJSON())).not.toContain('mock-google-secret');
  });

  it('enforces RETAIN, PITR, and hosted Vercel dashboard URLs for dev and prod stages', () => {
    for (const stage of ['dev', 'prod'] as const) {
      const cfg = getStageConfig(new cdk.App({ context: { stage } }));
      expect(cfg.removalPolicy).toBe(cdk.RemovalPolicy.RETAIN);
      expect(cfg.pointInTimeRecovery).toBe(true);
      expect(cfg.dashboardUrl).toBe('https://vera-mu-one.vercel.app');
      expect(cfg.callbackUrls).toContain('https://vera-mu-one.vercel.app/auth/callback');
      expect(cfg.logoutUrls).toContain('https://vera-mu-one.vercel.app');
    }
  });
});
