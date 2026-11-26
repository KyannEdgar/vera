import { describe, it } from 'vitest';
import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { StatefulStack } from '../../infra/stacks/stateful-stack.js';
import { ComputeStack } from '../../infra/stacks/compute-stack.js';
import { ApiStack } from '../../infra/stacks/api-stack.js';
import { getStageConfig } from '../../infra/config/stage-config.js';

describe('ApiStack Infrastructure Tests', () => {
  const app = new cdk.App();
  const config = getStageConfig(app);
  const env = { account: '123456789012', region: 'us-east-1' };

  const statefulStack = new StatefulStack(app, 'TestStatefulStack', {
    env,
    config,
  });

  const computeStack = new ComputeStack(app, 'TestComputeStack', {
    env,
    config,
    table: statefulStack.table,
    alertQueue: statefulStack.alertQueue,
    alertDlq: statefulStack.alertDlq,
  });

  const apiStack = new ApiStack(app, 'TestApiStack', {
    env,
    config,
    table: statefulStack.table,
    userPool: statefulStack.userPool,
    userPoolClient: statefulStack.userPoolClient,
    healthCheckWorkerArn: computeStack.healthCheckWorker.functionArn,
    schedulerExecutionRoleArn: computeStack.schedulerExecutionRole.roleArn,
    scheduleGroupName: computeStack.scheduleGroup.name!,
  });

  const template = Template.fromStack(apiStack);

  it('creates an HTTP API with CORS configuration', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Api', {
      ProtocolType: 'HTTP',
      CorsConfiguration: Match.objectLike({
        AllowHeaders: Match.arrayWith(['Content-Type', 'Authorization', 'X-Tenant-Id']),
        AllowMethods: Match.arrayWith(['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS']),
        AllowOrigins: ['*'],
      }),
    });
  });

  it('configures a Cognito JWT Authorizer', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
      AuthorizerType: 'JWT',
      IdentitySource: ['$request.header.Authorization'],
      Name: 'VeraJwtAuthorizer',
    });
  });

  it('provisions routes for monitor management with authorizer attached', () => {
    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'POST /v1/monitors',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/monitors',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/monitors/{monitorId}',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'PATCH /v1/monitors/{monitorId}',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'DELETE /v1/monitors/{monitorId}',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/monitors/{monitorId}/checks',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /v1/account',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'POST /v1/account/verify-email',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'POST /v1/monitors/{monitorId}/probe',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /incidents',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'PATCH /incidents/{incidentId}',
      AuthorizationType: 'JWT',
    });

    template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
      RouteKey: 'GET /alerts',
      AuthorizationType: 'JWT',
    });
  });

  it('grants API lambdas least-privilege IAM permissions for Scheduler, PassRole, and SES', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              'scheduler:CreateSchedule',
              'scheduler:UpdateSchedule',
              'scheduler:DeleteSchedule',
              'scheduler:GetSchedule',
            ]),
            Effect: 'Allow',
          }),
          Match.objectLike({
            Action: 'iam:PassRole',
            Condition: {
              StringEquals: {
                'iam:PassedToService': 'scheduler.amazonaws.com',
              },
            },
            Effect: 'Allow',
          }),
        ]),
      },
    });

    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: Match.arrayWith([
              'ses:GetAccount',
              'ses:GetEmailIdentity',
              'ses:CreateEmailIdentity',
            ]),
            Effect: 'Allow',
          }),
        ]),
      },
    });
  });
});
