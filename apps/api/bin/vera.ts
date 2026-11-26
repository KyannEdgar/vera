#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { getStageConfig } from '../infra/config/stage-config.js';
import { StatefulStack } from '../infra/stacks/stateful-stack.js';
import { ComputeStack } from '../infra/stacks/compute-stack.js';
import { ApiStack } from '../infra/stacks/api-stack.js';

const app = new cdk.App();
const config = getStageConfig(app);

const env: cdk.Environment = {
  account: process.env.CDK_DEFAULT_ACCOUNT || process.env.AWS_ACCOUNT_ID,
  region: process.env.CDK_DEFAULT_REGION || process.env.AWS_REGION || 'us-east-1',
};

// 1. Stateful Stack: DynamoDB, SQS+DLQ, Cognito User Pool
const statefulStack = new StatefulStack(app, `VeraStatefulStack-${config.stageName}`, {
  env,
  config,
  description: `Vera Stateful Infrastructure (${config.stageName}) - DynamoDB, SQS, Cognito`,
});

// 2. Compute Stack: Health Worker, Alert Consumer, EventBridge Scheduler Group
const computeStack = new ComputeStack(app, `VeraComputeStack-${config.stageName}`, {
  env,
  config,
  table: statefulStack.table,
  alertQueue: statefulStack.alertQueue,
  alertDlq: statefulStack.alertDlq,
  description: `Vera Compute Infrastructure (${config.stageName}) - Health Check & Alert Lambdas`,
});

// ComputeStack depends on StatefulStack resources
computeStack.addStackDependency(statefulStack);

// 3. API Stack: API Gateway HTTP API, Cognito Authorizer, Monitor CRUD Lambdas
const apiStack = new ApiStack(app, `VeraApiStack-${config.stageName}`, {
  env,
  config,
  table: statefulStack.table,
  alertQueue: statefulStack.alertQueue,
  userPool: statefulStack.userPool,
  userPoolClient: statefulStack.userPoolClient,
  healthCheckWorkerArn: computeStack.healthCheckWorker.functionArn,
  schedulerExecutionRoleArn: computeStack.schedulerExecutionRole.roleArn,
  scheduleGroupName: computeStack.scheduleGroup.name!,
  description: `Vera API Infrastructure (${config.stageName}) - HTTP API & Monitor CRUD`,
});

// ApiStack depends on both StatefulStack and ComputeStack
apiStack.addStackDependency(statefulStack);
apiStack.addStackDependency(computeStack);

cdk.Tags.of(app).add('Project', 'Vera');
cdk.Tags.of(app).add('Stage', config.stageName);

app.synth();
