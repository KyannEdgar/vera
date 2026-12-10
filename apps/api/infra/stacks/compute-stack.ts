import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import { Node26Function } from '../constructs/lambda-node.js';
import { StageConfig } from '../config/stage-config.js';
import { EVENTBRIDGE_SCHEDULE_GROUP_NAME } from '@vera/shared';

export interface ComputeStackProps extends cdk.StackProps {
  table: dynamodb.ITableV2;
  alertQueue: sqs.IQueue;
  alertDlq: sqs.IQueue;
  config: StageConfig;
}

export class ComputeStack extends cdk.Stack {
  public readonly healthCheckWorker: Node26Function;
  public readonly alertConsumer: Node26Function;
  public readonly scheduleGroup: scheduler.CfnScheduleGroup;
  public readonly schedulerExecutionRole: iam.Role;
  public readonly dlqAlarm: cloudwatch.Alarm;

  constructor(scope: Construct, id: string, props: ComputeStackProps) {
    super(scope, id, props);

    const { table, alertQueue, alertDlq, config } = props;

    // 1. Amazon EventBridge Schedule Group (vera-monitors)
    this.scheduleGroup = new scheduler.CfnScheduleGroup(this, 'MonitorScheduleGroup', {
      name: `${EVENTBRIDGE_SCHEDULE_GROUP_NAME}-${config.stageName}`,
      tags: [
        { key: 'Project', value: 'Vera' },
        { key: 'Stage', value: config.stageName },
      ],
    });

    // 2. Scheduler Execution IAM Role: EventBridge Scheduler assumes this role to invoke the Health Worker
    this.schedulerExecutionRole = new iam.Role(this, 'SchedulerExecutionRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com'),
      description: 'Allows EventBridge Scheduler to trigger the Vera Health Check Worker Lambda',
    });

    // 3. Health-Check Worker Lambda: Executes HTTP probes & detects state transitions
    const healthCheckEntry = fileURLToPath(
      new URL('../../src/handlers/workers/health-check.ts', import.meta.url)
    );

    this.healthCheckWorker = new Node26Function(this, 'HealthCheckWorker', {
      entry: healthCheckEntry,
      timeout: cdk.Duration.seconds(30),
      memorySize: 512,
      serviceName: 'health-check-worker',
      environment: {
        TABLE_NAME: table.tableName,
        ALERT_QUEUE_URL: alertQueue.queueUrl,
        SCHEDULE_GROUP_NAME: this.scheduleGroup.name!,
      },
    });

    // Grant least-privilege IAM permissions to Health Check Worker
    table.grantReadWriteData(this.healthCheckWorker);
    alertQueue.grantSendMessages(this.healthCheckWorker);
    this.healthCheckWorker.addToRolePolicy(
      new iam.PolicyStatement({
        sid: 'AllowOrphanedScheduleCleanup',
        effect: iam.Effect.ALLOW,
        actions: ['scheduler:DeleteSchedule'],
        resources: [
          `arn:aws:scheduler:${this.region}:${this.account}:schedule/${this.scheduleGroup.name}/*`,
        ],
      })
    );

    // Grant Scheduler Role permission to invoke Health Check Worker
    this.healthCheckWorker.grantInvoke(this.schedulerExecutionRole);

    // 4. Alert Consumer Lambda: Consumes SQS alerts & dispatches transactional emails via SES
    const alertConsumerEntry = fileURLToPath(
      new URL('../../src/handlers/workers/alert-consumer.ts', import.meta.url)
    );

    this.alertConsumer = new Node26Function(this, 'AlertConsumer', {
      entry: alertConsumerEntry,
      timeout: cdk.Duration.seconds(15),
      memorySize: 256,
      serviceName: 'alert-consumer',
      environment: {
        TABLE_NAME: table.tableName,
        ALERT_FROM_EMAIL: config.alertFromEmail,
        STAGE: config.stageName,
        SEND_REAL_EMAILS: config.sendRealEmails === false ? 'false' : 'true',
        DASHBOARD_URL: config.dashboardUrl || 'https://vera-mu-one.vercel.app',
      },
    });

    // Allow Alert Consumer to record delivery history in DynamoDB
    table.grantWriteData(this.alertConsumer);

    // Wire SQS Queue as event source with Partial Batch Failure handling
    this.alertConsumer.addEventSource(
      new lambdaEventSources.SqsEventSource(alertQueue, {
        batchSize: 10,
        maxBatchingWindow: cdk.Duration.seconds(5),
        reportBatchItemFailures: true,
      })
    );

    // Grant least-privilege SES sending permissions scoped to the configured sender address
    const bareFromEmail =
      config.alertFromEmail.match(/<([^>]+)>/)?.[1]?.trim() || config.alertFromEmail.trim();
    this.alertConsumer.addToRolePolicy(
      new iam.PolicyStatement({
        sid: 'AllowTransactionalSesEmail',
        effect: iam.Effect.ALLOW,
        actions: ['ses:SendEmail'],
        resources: ['*'], // Required in SES Sandbox so recipient identities remain permitted
        conditions: {
          StringEquals: {
            'ses:FromAddress': bareFromEmail,
          },
        },
      })
    );

    // 5. CloudWatch Metric Alarm on SQS DLQ Depth
    this.dlqAlarm = new cloudwatch.Alarm(this, 'DlqDepthAlarm', {
      alarmName: `Vera-AlertDlqDepthAlarm-${config.stageName}`,
      metric: alertDlq.metricApproximateNumberOfMessagesVisible({
        period: cdk.Duration.minutes(1),
        statistic: 'Maximum',
      }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      alarmDescription: 'Alert messages failed all retries and landed in the SQS DLQ.',
    });

    // CloudFormation Outputs
    new cdk.CfnOutput(this, 'ScheduleGroupNameOutput', {
      value: this.scheduleGroup.name!,
      description: 'EventBridge Schedule Group Name',
      exportName: `${config.stageName}-VeraScheduleGroupName`,
    });

    new cdk.CfnOutput(this, 'SchedulerExecutionRoleArnOutput', {
      value: this.schedulerExecutionRole.roleArn,
      description: 'Scheduler Execution Role ARN',
      exportName: `${config.stageName}-VeraSchedulerRoleArn`,
    });

    new cdk.CfnOutput(this, 'HealthCheckWorkerArnOutput', {
      value: this.healthCheckWorker.functionArn,
      description: 'Health Check Worker Lambda ARN',
      exportName: `${config.stageName}-VeraHealthCheckWorkerArn`,
    });
  }
}
