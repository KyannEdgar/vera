import * as cdk from 'aws-cdk-lib';
import { Template, Match } from 'aws-cdk-lib/assertions';
import { describe, it, expect } from 'vitest';
import { StatefulStack } from '../../infra/stacks/stateful-stack.js';
import { ComputeStack } from '../../infra/stacks/compute-stack.js';

describe('ComputeStack IaC Unit Tests', () => {
  const app = new cdk.App();
  const config = {
    stageName: 'dev' as const,
    removalPolicy: cdk.RemovalPolicy.DESTROY,
    pointInTimeRecovery: false,
    alertFromEmail: 'test@vera.dev',
    callbackUrls: ['http://localhost:3000/auth/callback'],
    logoutUrls: ['http://localhost:3000'],
  };

  const statefulStack = new StatefulStack(app, 'TestStatefulStack', { config });
  const computeStack = new ComputeStack(app, 'TestComputeStack', {
    config,
    table: statefulStack.table,
    alertQueue: statefulStack.alertQueue,
    alertDlq: statefulStack.alertDlq,
  });

  const template = Template.fromStack(computeStack);

  it('creates an EventBridge Schedule Group for monitor schedules', () => {
    template.hasResourceProperties('AWS::Scheduler::ScheduleGroup', {
      Name: 'vera-monitors-dev',
    });
  });

  it('provisions Scheduler Execution Role assumed by scheduler.amazonaws.com', () => {
    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          {
            Action: 'sts:AssumeRole',
            Effect: 'Allow',
            Principal: {
              Service: 'scheduler.amazonaws.com',
            },
          },
        ],
      },
    });
  });

  it('configures Lambdas with Node.js 26 ESM and ARM64 Graviton architecture', () => {
    template.hasResourceProperties('AWS::Lambda::Function', {
      Runtime: 'nodejs26.x',
      Architectures: ['arm64'],
      TracingConfig: {
        Mode: 'Active',
      },
    });
  });

  it('configures Alert Consumer with SQS Event Source Mapping and Partial Batch Failures', () => {
    template.hasResourceProperties('AWS::Lambda::EventSourceMapping', {
      FunctionResponseTypes: ['ReportBatchItemFailures'],
      BatchSize: 10,
    });
  });

  it('creates CloudWatch Alarm on SQS DLQ depth', () => {
    template.hasResourceProperties('AWS::CloudWatch::Alarm', {
      ComparisonOperator: 'GreaterThanOrEqualToThreshold',
      EvaluationPeriods: 1,
      Threshold: 1,
      MetricName: 'ApproximateNumberOfMessagesVisible',
    });
  });

  it('scopes AlertConsumer SES policy to ses:SendEmail from configured sender', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Action: 'ses:SendEmail',
            Effect: 'Allow',
            Condition: {
              StringEquals: {
                'ses:FromAddress': 'test@vera.dev',
              },
            },
          }),
        ]),
      },
    });
  });
});
