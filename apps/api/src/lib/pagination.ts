import { MAX_TELEMETRY_PAGE_SIZE, USER_VISIBLE_RETENTION_DAYS } from '@vera/shared';

export class QueryValidationError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = 'QueryValidationError';
  }
}

export interface ParsedTelemetryQuery {
  limit: number;
  from?: string;
  to?: string;
  emptyWindow: boolean;
  exclusiveStartKey?: Record<string, unknown>;
}

interface ParseOptions {
  defaultLimit: number;
  maxLimit?: number;
  expectedPk: string;
  expectedSkPrefix: string;
  clampToUserRetention?: boolean;
}

function parseOptionalIsoDate(raw: string | undefined, paramName: 'from' | 'to'): string | undefined {
  if (!raw || !raw.trim()) return undefined;
  const parsed = Date.parse(raw);
  if (Number.isNaN(parsed)) {
    throw new QueryValidationError(`Invalid "${paramName}" ISO timestamp`);
  }
  return new Date(parsed).toISOString();
}

export function parseTelemetryQuery(
  query: Record<string, string | undefined> | undefined,
  options: ParseOptions
): ParsedTelemetryQuery {
  const maxLimit = options.maxLimit ?? MAX_TELEMETRY_PAGE_SIZE;
  const limitRaw = query?.limit;
  let limit = options.defaultLimit;
  if (limitRaw !== undefined && limitRaw.trim() !== '') {
    const parsedLimit = Number.parseInt(limitRaw, 10);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      throw new QueryValidationError('Invalid "limit" query parameter');
    }
    limit = Math.min(parsedLimit, maxLimit);
  }

  let from = parseOptionalIsoDate(query?.from, 'from');
  const to = parseOptionalIsoDate(query?.to, 'to');
  if (from && to && Date.parse(from) > Date.parse(to)) {
    throw new QueryValidationError('"from" timestamp must be earlier than or equal to "to"');
  }

  let emptyWindow = false;
  if (options.clampToUserRetention ?? true) {
    const minFromMs = Date.now() - USER_VISIBLE_RETENTION_DAYS * 86400_000;
    const minFromIso = new Date(minFromMs).toISOString();
    if (to && Date.parse(to) < minFromMs) {
      emptyWindow = true;
    } else if (!from || Date.parse(from) < minFromMs) {
      from = minFromIso;
    }
  }

  let exclusiveStartKey: Record<string, unknown> | undefined;
  if (query?.cursor && query.cursor.trim() !== '') {
    try {
      const decoded = JSON.parse(
        Buffer.from(query.cursor, 'base64url').toString('utf8')
      ) as unknown;
      if (
        !decoded ||
        typeof decoded !== 'object' ||
        Array.isArray(decoded) ||
        (decoded as Record<string, unknown>).PK !== options.expectedPk ||
        typeof (decoded as Record<string, unknown>).SK !== 'string' ||
        !String((decoded as Record<string, unknown>).SK).startsWith(options.expectedSkPrefix)
      ) {
        throw new QueryValidationError('Invalid pagination cursor');
      }
      exclusiveStartKey = decoded as Record<string, unknown>;
    } catch (err) {
      if (err instanceof QueryValidationError) throw err;
      throw new QueryValidationError('Invalid pagination cursor');
    }
  }

  return { limit, from, to, emptyWindow, exclusiveStartKey };
}

export function encodeCursor(
  lastEvaluatedKey?: Record<string, unknown>
): string | undefined {
  if (!lastEvaluatedKey) return undefined;
  return Buffer.from(JSON.stringify(lastEvaluatedKey), 'utf8').toString('base64url');
}

export function buildPrefixedRangeQuery(
  pk: string,
  skPrefix: string,
  from?: string,
  to?: string
): {
  KeyConditionExpression: string;
  ExpressionAttributeValues: Record<string, unknown>;
} {
  if (!from && !to) {
    return {
      KeyConditionExpression: 'PK = :pk AND begins_with(SK, :skPrefix)',
      ExpressionAttributeValues: {
        ':pk': pk,
        ':skPrefix': skPrefix,
      },
    };
  }

  return {
    KeyConditionExpression: 'PK = :pk AND SK BETWEEN :skFrom AND :skTo',
    ExpressionAttributeValues: {
      ':pk': pk,
      ':skFrom': from ? `${skPrefix}${from}` : skPrefix,
      ':skTo': to ? `${skPrefix}${to}\uffff` : `${skPrefix}\uffff`,
    },
  };
}
