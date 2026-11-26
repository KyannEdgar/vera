import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { z } from 'zod';
import { logger } from '../../lib/logger.js';
import { tracer } from '../../lib/tracer.js';
import {
  extractTenantEmail,
  extractTenantId,
  jsonResponse,
  errorResponse,
} from '../../lib/api-response.js';
import { getOrCreateTenantProfile } from '../../lib/plan-guard.js';
import { requestEmailIdentityVerification } from '../../lib/ses-identity.js';

const ddbClient = tracer.captureAWSv3Client(new DynamoDBClient({}));
const docClient = DynamoDBDocumentClient.from(ddbClient);
const sesClient = tracer.captureAWSv3Client(new SESv2Client({}));

const TABLE_NAME = process.env.TABLE_NAME || '';

const VerifyEmailBodySchema = z
  .object({
    email: z.string().email().optional(),
  })
  .optional();

export const handler = async (
  event: APIGatewayProxyEventV2
): Promise<APIGatewayProxyStructuredResultV2> => {
  try {
    const tenantId = extractTenantId(event);
    const jwtEmail = extractTenantEmail(event);

    let requestedEmail: string | undefined;
    if (event.body) {
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(event.body);
      } catch {
        return errorResponse(400, 'Invalid JSON request body');
      }

      const parsedBody = VerifyEmailBodySchema.safeParse(parsedJson);
      if (!parsedBody.success) {
        return errorResponse(400, 'Invalid email address', parsedBody.error.format());
      }
      requestedEmail = parsedBody.data?.email;
    }

    const profile = await getOrCreateTenantProfile(docClient, TABLE_NAME, tenantId, jwtEmail);
    const targetEmail = requestedEmail ?? jwtEmail ?? profile.email;

    if (!targetEmail) {
      return errorResponse(400, 'No email address provided or associated with this account.');
    }

    const result = await requestEmailIdentityVerification(sesClient, targetEmail);
    logger.info('Processed SES email verification request', {
      tenantId,
      email: result.email,
      status: result.status,
      verified: result.verified,
      verificationSent: result.verificationSent,
    });

    return jsonResponse(200, result);
  } catch (err: unknown) {
    logger.error('Error requesting SES email verification', { err });
    const message = err instanceof Error ? err.message : 'Internal server error';
    return errorResponse(500, message);
  }
};
