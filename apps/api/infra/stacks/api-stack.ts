import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as apigwv2Integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as apigwv2Authorizers from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import { Node26Function } from '../constructs/lambda-node.js';
import { StageConfig } from '../config/stage-config.js';

export interface ApiStackProps extends cdk.StackProps {
  table: dynamodb.ITableV2;
  alertQueue?: sqs.IQueue;
  userPool: cognito.IUserPool;
  userPoolClient: cognito.IUserPoolClient;
  healthCheckWorkerArn: string;
  schedulerExecutionRoleArn: string;
  scheduleGroupName: string;
  config: StageConfig;
}

export class ApiStack extends cdk.Stack {
  public readonly httpApi: apigwv2.HttpApi;
  public readonly authorizer: apigwv2Authorizers.HttpUserPoolAuthorizer;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const {
      table,
      alertQueue,
      userPool,
      userPoolClient,
      healthCheckWorkerArn,
      schedulerExecutionRoleArn,
      scheduleGroupName,
      config,
    } = props;

    // 1. Amazon API Gateway HTTP API
    this.httpApi = new apigwv2.HttpApi(this, 'VeraHttpApi', {
      apiName: `vera-api-${config.stageName}`,
      description: `Vera Monitor CRUD API (${config.stageName})`,
      corsPreflight: {
        allowOrigins: ['*'],
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.PATCH,
          apigwv2.CorsHttpMethod.DELETE,
          apigwv2.CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ['Content-Type', 'Authorization', 'X-Tenant-Id', 'X-Tenant-Email'],
        maxAge: cdk.Duration.days(1),
      },
    });

    // 2. Cognito User Pool Authorizer for HTTP API
    this.authorizer = new apigwv2Authorizers.HttpUserPoolAuthorizer(
      'VeraJwtAuthorizer',
      userPool,
      {
        userPoolClients: [userPoolClient],
        identitySource: ['$request.header.Authorization'],
      }
    );

    const sharedEnv: Record<string, string> = {
      TABLE_NAME: table.tableName,
      SCHEDULE_GROUP_NAME: scheduleGroupName,
      HEALTH_CHECK_WORKER_ARN: healthCheckWorkerArn,
      SCHEDULER_ROLE_ARN: schedulerExecutionRoleArn,
      STAGE: config.stageName,
    };

    // Helper to instantiate CRUD Lambdas
    const createApiFunction = (
      name: string,
      handlerRelPath: string,
      options?: { timeout?: cdk.Duration; extraEnv?: Record<string, string> }
    ) => {
      const entry = fileURLToPath(new URL(handlerRelPath, import.meta.url));
      const fn = new Node26Function(this, name, {
        entry,
        timeout: options?.timeout ?? cdk.Duration.seconds(10),
        memorySize: 256,
        serviceName: name.toLowerCase(),
        environment: {
          ...sharedEnv,
          ...options?.extraEnv,
        },
      });

      // Grant DynamoDB access
      table.grantReadWriteData(fn);

      // Grant EventBridge Scheduler operations
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'AllowEventBridgeScheduleManagement',
          effect: iam.Effect.ALLOW,
          actions: [
            'scheduler:CreateSchedule',
            'scheduler:UpdateSchedule',
            'scheduler:DeleteSchedule',
            'scheduler:GetSchedule',
          ],
          resources: [
            `arn:aws:scheduler:${this.region}:${this.account}:schedule/${scheduleGroupName}/*`,
          ],
        })
      );

      // Grant iam:PassRole for Scheduler execution role
      fn.addToRolePolicy(
        new iam.PolicyStatement({
          sid: 'AllowPassRoleToScheduler',
          effect: iam.Effect.ALLOW,
          actions: ['iam:PassRole'],
          resources: [schedulerExecutionRoleArn],
          conditions: {
            StringEquals: {
              'iam:PassedToService': 'scheduler.amazonaws.com',
            },
          },
        })
      );

      return fn;
    };

    const createMonitorFn = createApiFunction(
      'CreateMonitorFunction',
      '../../src/handlers/api/create-monitor.ts'
    );
    const listMonitorsFn = createApiFunction(
      'ListMonitorsFunction',
      '../../src/handlers/api/list-monitors.ts'
    );
    const getMonitorFn = createApiFunction(
      'GetMonitorFunction',
      '../../src/handlers/api/get-monitor.ts'
    );
    const updateMonitorFn = createApiFunction(
      'UpdateMonitorFunction',
      '../../src/handlers/api/update-monitor.ts'
    );
    const deleteMonitorFn = createApiFunction(
      'DeleteMonitorFunction',
      '../../src/handlers/api/delete-monitor.ts'
    );
    const getChecksFn = createApiFunction(
      'GetChecksFunction',
      '../../src/handlers/api/get-checks.ts'
    );
    const getAccountFn = createApiFunction(
      'GetAccountFunction',
      '../../src/handlers/api/get-account.ts'
    );
    const verifyEmailFn = createApiFunction(
      'VerifyEmailFunction',
      '../../src/handlers/api/verify-email.ts'
    );
    const sesIdentityPolicy = new iam.PolicyStatement({
      sid: 'AllowSesIdentityVerificationManagement',
      effect: iam.Effect.ALLOW,
      actions: ['ses:GetAccount', 'ses:GetEmailIdentity', 'ses:CreateEmailIdentity'],
      resources: ['*'],
    });
    for (const fn of [getAccountFn, verifyEmailFn, createMonitorFn, updateMonitorFn]) {
      fn.addToRolePolicy(sesIdentityPolicy);
    }

    const probeNowFn = createApiFunction(
      'ProbeNowFunction',
      '../../src/handlers/api/probe-now.ts',
      {
        timeout: cdk.Duration.seconds(35),
        extraEnv: alertQueue ? { ALERT_QUEUE_URL: alertQueue.queueUrl } : undefined,
      }
    );
    if (alertQueue) {
      alertQueue.grantSendMessages(probeNowFn);
    }

    const listIncidentsFn = createApiFunction(
      'ListIncidentsFunction',
      '../../src/handlers/api/list-incidents.ts'
    );
    const updateIncidentFn = createApiFunction(
      'UpdateIncidentFunction',
      '../../src/handlers/api/update-incident.ts'
    );
    const listAlertsFn = createApiFunction(
      'ListAlertsFunction',
      '../../src/handlers/api/list-alerts.ts'
    );

    // 3. Register HTTP API Routes with Cognito Authorizer
    this.httpApi.addRoutes({
      path: '/v1/account',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'GetAccountIntegration',
        getAccountFn
      ),
      authorizer: this.authorizer,
    });
    this.httpApi.addRoutes({
      path: '/v1/account/verify-email',
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'VerifyEmailIntegration',
        verifyEmailFn
      ),
      authorizer: this.authorizer,
    });
    this.httpApi.addRoutes({
      path: '/v1/monitors',
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'CreateMonitorIntegration',
        createMonitorFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ListMonitorsIntegration',
        listMonitorsFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors/{monitorId}',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'GetMonitorIntegration',
        getMonitorFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors/{monitorId}',
      methods: [apigwv2.HttpMethod.PATCH],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'UpdateMonitorIntegration',
        updateMonitorFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors/{monitorId}',
      methods: [apigwv2.HttpMethod.DELETE],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'DeleteMonitorIntegration',
        deleteMonitorFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors/{monitorId}/checks',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'GetChecksIntegration',
        getChecksFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/monitors/{monitorId}/probe',
      methods: [apigwv2.HttpMethod.POST],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ProbeNowIntegration',
        probeNowFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/incidents',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ListIncidentsIntegration',
        listIncidentsFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/incidents',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ListIncidentsV1Integration',
        listIncidentsFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/incidents/{incidentId}',
      methods: [apigwv2.HttpMethod.PATCH],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'UpdateIncidentIntegration',
        updateIncidentFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/incidents/{incidentId}',
      methods: [apigwv2.HttpMethod.PATCH],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'UpdateIncidentV1Integration',
        updateIncidentFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/alerts',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ListAlertsIntegration',
        listAlertsFn
      ),
      authorizer: this.authorizer,
    });

    this.httpApi.addRoutes({
      path: '/v1/alerts',
      methods: [apigwv2.HttpMethod.GET],
      integration: new apigwv2Integrations.HttpLambdaIntegration(
        'ListAlertsV1Integration',
        listAlertsFn
      ),
      authorizer: this.authorizer,
    });

    // CloudFormation Outputs
    new cdk.CfnOutput(this, 'ApiEndpointOutput', {
      value: this.httpApi.apiEndpoint,
      description: 'API Gateway HTTP API Endpoint URL',
      exportName: `${config.stageName}-VeraApiEndpoint`,
    });
  }
}
