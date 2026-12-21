'use strict';

const dotenv = require('dotenv');

dotenv.config();

function required(name, source) {
  const value = source[name];
  if (!value || !String(value).trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return String(value).trim();
}

function loadEnv(source = process.env) {
  const nodeEnv = source.NODE_ENV || 'development';
  const corsOrigins = (source.CORS_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (nodeEnv === 'production' && corsOrigins.includes('*')) {
    throw new Error('CORS_ORIGINS must not contain wildcard (*) in production');
  }
  const bypass = source.DEV_AUTH_BYPASS || 'false';
  if (!['true', 'false'].includes(bypass)) throw new Error('DEV_AUTH_BYPASS must be exactly true or false');
  if (bypass === 'true' && nodeEnv !== 'development') throw new Error('DEV_AUTH_BYPASS is allowed only in development');
  if (bypass === 'true' && (source.VERCEL || source.VERCEL_ENV)) throw new Error('DEV_AUTH_BYPASS is forbidden on Vercel');
  if (bypass === 'true' && (!source.DEV_AUTH_BYPASS_KEY || source.DEV_AUTH_BYPASS_KEY.length < 32)) throw new Error('DEV_AUTH_BYPASS_KEY must be at least 32 characters');
  const maxStaffPerDay = Number(source.MAX_STAFF_PER_DAY || 100);
  if (!Number.isInteger(maxStaffPerDay) || maxStaffPerDay < 1) throw new Error('MAX_STAFF_PER_DAY must be a positive integer');

  return Object.freeze({
    nodeEnv,
    isProduction: nodeEnv === 'production',
    port: Number.parseInt(source.PORT || '5000', 10),
    mongoUri: required('MONGODB_URI', source),
    jwtSecret: required('JWT_SECRET', source),
    jwtExpiresIn: source.JWT_EXPIRES_IN || '7d',
    jwtIssuer: source.JWT_ISSUER || 'duty-roster-api',
    jwtAudience: source.JWT_AUDIENCE || 'duty-roster-client',
    dutyTimezone: source.DUTY_TIMEZONE || 'Asia/Ho_Chi_Minh',
    maxStaffPerDay,
    dutyShiftCodes: (source.DUTY_SHIFT_CODES || 'morning,afternoon,night').split(',').map((code) => code.trim()).filter(Boolean),
    corsOrigins,
    devAuthBypass: bypass === 'true', devAuthBypassKey: source.DEV_AUTH_BYPASS_KEY,
    zaloUserInfoUrl: source.ZALO_USER_INFO_URL || 'https://graph.zalo.me/v2.0/me',
    zaloIdentityTimeoutMs: Number(source.ZALO_IDENTITY_TIMEOUT_MS || 5000),
    loginRateWindowMs: Number(source.AUTH_LOGIN_RATE_WINDOW_MS || 60000), loginRateMax: Number(source.AUTH_LOGIN_RATE_MAX || 10)
  });
}

module.exports = { loadEnv };
