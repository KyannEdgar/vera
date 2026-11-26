import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

export interface NodejsFunctionProps extends Omit<nodejs.NodejsFunctionProps, 'runtime' | 'logGroup'> {
  serviceName?: string;
  logRetentionDays?: logs.RetentionDays;
}

/**
 * Enterprise L3 Construct standardizing Node.js 26 ESM Lambdas with:
 * - esbuild bundling for ESM & source maps
 * - AWS X-Ray active distributed tracing
 * - AWS Lambda Powertools environment standards
 * - Managed CloudWatch log groups with retention policies
 */
export class Node26Function extends nodejs.NodejsFunction {
  constructor(scope: Construct, id: string, props: NodejsFunctionProps) {
    const serviceName = props.serviceName || id;

    const logGroup = new logs.LogGroup(scope, `${id}LogGroup`, {
      retention: props.logRetentionDays || logs.RetentionDays.TWO_WEEKS,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    super(scope, id, {
      ...props,
      runtime: lambda.Runtime.NODEJS_26_X,
      architecture: lambda.Architecture.ARM_64, // Cost & performance optimized AWS Graviton
      tracing: lambda.Tracing.ACTIVE,
      logGroup,
      bundling: {
        format: nodejs.OutputFormat.ESM,
        target: 'es2022',
        minify: true,
        sourceMap: true,
        mainFields: ['module', 'main'],
        banner: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);",
        ...props.bundling,
      },
      environment: {
        NODE_OPTIONS: '--enable-source-maps',
        POWERTOOLS_SERVICE_NAME: serviceName,
        POWERTOOLS_LOG_LEVEL: 'INFO',
        ...props.environment,
      },
    });
  }
}
