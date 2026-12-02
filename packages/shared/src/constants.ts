export const EVENTBRIDGE_SCHEDULE_GROUP_NAME = 'vera-monitors';

export const ALLOWED_INTERVALS_MINUTES = [1, 5, 15, 30, 60] as const;

export const DEFAULT_TIMEOUT_MS = 5000;
export const MAX_TIMEOUT_MS = 30000;

export const USER_VISIBLE_RETENTION_DAYS = 30;

export const CHECK_RETENTION_DAYS = USER_VISIBLE_RETENTION_DAYS;

export const DB_TTL_RETENTION_DAYS = 60;

export const MAX_TELEMETRY_PAGE_SIZE = 1000;

export const MAX_FREE_TIER_MONITORS = 5;
