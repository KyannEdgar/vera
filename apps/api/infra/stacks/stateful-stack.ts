import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';
import { StageConfig } from '../config/stage-config.js';

export interface StatefulStackProps extends cdk.StackProps {
  config: StageConfig;
}

export class StatefulStack extends cdk.Stack {
  public readonly table: dynamodb.TableV2;
  public readonly alertQueue: sqs.Queue;
  public readonly alertDlq: sqs.Queue;
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly userPoolDomain: cognito.UserPoolDomain;
  public readonly googleIdp?: cognito.UserPoolIdentityProviderGoogle;

  constructor(scope: Construct, id: string, props: StatefulStackProps) {
    super(scope, id, props);

    const { config } = props;

    // 1. Amazon DynamoDB: Single-table design
    this.table = new dynamodb.TableV2(this, 'VeraTable', {
      partitionKey: { name: 'PK', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'SK', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      timeToLiveAttribute: 'ttl',
      pointInTimeRecoverySpecification: {
        pointInTimeRecoveryEnabled: config.pointInTimeRecovery,
      },
      removalPolicy: config.removalPolicy,
      globalSecondaryIndexes: [
        {
          indexName: 'GSI1',
          partitionKey: { name: 'GSI1PK', type: dynamodb.AttributeType.STRING },
          sortKey: { name: 'GSI1SK', type: dynamodb.AttributeType.STRING },
          projectionType: dynamodb.ProjectionType.ALL,
        },
      ],
    });

    // 2. SQS Dead-Letter Queue (DLQ)
    this.alertDlq = new sqs.Queue(this, 'AlertDlq', {
      retentionPeriod: cdk.Duration.days(14),
      enforceSSL: true,
      removalPolicy: config.removalPolicy,
    });

    // 3. SQS Alert Queue (Decoupling workers from email delivery)
    // Visibility timeout is set to 90s (6x the 15s consumer Lambda timeout)
    this.alertQueue = new sqs.Queue(this, 'AlertQueue', {
      visibilityTimeout: cdk.Duration.seconds(90),
      enforceSSL: true,
      deadLetterQueue: {
        queue: this.alertDlq,
        maxReceiveCount: 3,
      },
      removalPolicy: config.removalPolicy,
    });

    // 4. Amazon Cognito User Pool for Tenant Authentication
    this.userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: false,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: config.removalPolicy,
    });

    // 5. Cognito Hosted UI Domain for OAuth2 / Google Sign-In
    const domainPrefix = `vera-auth-${config.stageName}-${this.node.addr.slice(0, 8)}`.toLowerCase();
    this.userPoolDomain = this.userPool.addDomain('VeraAuthDomain', {
      cognitoDomain: {
        domainPrefix,
      },
    });

    // 6. Optional Google Identity Provider (Enabled when Google OAuth credentials provided)
    const supportedIdentityProviders: cognito.UserPoolClientIdentityProvider[] = [
      cognito.UserPoolClientIdentityProvider.COGNITO,
    ];

    if (config.googleOAuthSecretName) {
      const clientId =
        config.googleClientId ||
        cdk.SecretValue.secretsManager(config.googleOAuthSecretName, {
          jsonField: 'clientId',
        }).unsafeUnwrap();

      this.googleIdp = new cognito.UserPoolIdentityProviderGoogle(this, 'GoogleIdP', {
        userPool: this.userPool,
        clientId,
        clientSecretValue: cdk.SecretValue.secretsManager(config.googleOAuthSecretName, {
          jsonField: 'clientSecret',
        }),
        scopes: ['profile', 'email', 'openid'],
        attributeMapping: {
          email: cognito.ProviderAttribute.GOOGLE_EMAIL,
          givenName: cognito.ProviderAttribute.GOOGLE_GIVEN_NAME,
          familyName: cognito.ProviderAttribute.GOOGLE_FAMILY_NAME,
        },
      });

      supportedIdentityProviders.push(cognito.UserPoolClientIdentityProvider.GOOGLE);
    }

    // 7. Cognito User Pool App Client with OAuth 2.0 Flows
    this.userPoolClient = new cognito.UserPoolClient(this, 'UserPoolClient', {
      userPool: this.userPool,
      authFlows: {
        userSrp: true,
        userPassword: true,
      },
      supportedIdentityProviders,
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
        },
        scopes: [
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.PROFILE,
        ],
        callbackUrls: config.callbackUrls,
        logoutUrls: config.logoutUrls,
      },
      preventUserExistenceErrors: true,
    });

    if (this.googleIdp) {
      this.userPoolClient.node.addDependency(this.googleIdp);
    }

    // CloudFormation Outputs for discovery & cross-stack integration
    new cdk.CfnOutput(this, 'TableNameOutput', {
      value: this.table.tableName,
      description: 'DynamoDB Table Name',
      exportName: `${props.config.stageName}-VeraTableName`,
    });

    new cdk.CfnOutput(this, 'AlertQueueUrlOutput', {
      value: this.alertQueue.queueUrl,
      description: 'SQS Alert Queue URL',
      exportName: `${props.config.stageName}-VeraAlertQueueUrl`,
    });

    new cdk.CfnOutput(this, 'UserPoolIdOutput', {
      value: this.userPool.userPoolId,
      description: 'Cognito User Pool ID',
      exportName: `${props.config.stageName}-VeraUserPoolId`,
    });

    new cdk.CfnOutput(this, 'UserPoolClientIdOutput', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito User Pool Client ID',
      exportName: `${props.config.stageName}-VeraUserPoolClientId`,
    });

    new cdk.CfnOutput(this, 'AuthDomainOutput', {
      value: this.userPoolDomain.baseUrl(),
      description: 'Cognito OAuth Auth Domain URL (Google Callback)',
      exportName: `${props.config.stageName}-VeraAuthDomain`,
    });
  }
}
