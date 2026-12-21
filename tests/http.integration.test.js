'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/appFactory');
const { createAuthService } = require('../src/services/auth.service');

const ids = { admin: '507f1f77bcf86cd799439011', viewer: '507f1f77bcf86cd799439012' };
function makeUser(id, role) { return { _id: id, zaloUserId: `${role}-zalo`, displayName: role, role, isActive: true, authVersion: 0, save: async () => {} }; }
function request(app, { method = 'GET', path, body, headers = {} }) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0);
    server.once('listening', () => {
      const payload = body === undefined ? undefined : JSON.stringify(body);
      const options = { hostname: '127.0.0.1', port: server.address().port, path, method, headers: { ...headers } };
      if (payload) { options.headers['Content-Type'] = 'application/json'; options.headers['Content-Length'] = Buffer.byteLength(payload); }
      const req = http.request(options, (res) => { let text = ''; res.on('data', (chunk) => { text += chunk; }); res.on('end', () => server.close(() => resolve({ status: res.statusCode, body: JSON.parse(text) }))); });
      req.on('error', (error) => server.close(() => reject(error))); if (payload) req.write(payload); req.end();
    });
  });
}
function fixture({ connectDatabase = async () => {} } = {}) {
  const users = [makeUser(ids.admin, 'admin'), makeUser(ids.viewer, 'viewer')];
  const User = { findOne: async ({ zaloUserId }) => users.find((user) => user.zaloUserId === zaloUserId) || null, findById: async (id) => users.find((user) => user._id === String(id)) || null };
  const config = { corsOrigins: [], mongoUri: 'mongodb://127.0.0.1:27099/duty-roster-test', jwtSecret: 'x'.repeat(40), jwtIssuer: 'test', jwtAudience: 'test-client', jwtExpiresIn: '1h', devAuthBypass: false, dutyTimezone: 'Asia/Ho_Chi_Minh', maxStaffPerDay: 5, loginRateWindowMs: 60000, loginRateMax: 2 };
  const authService = createAuthService({ config });
  const scheduleService = { getWeek: async () => ({ weekStart: '2026-12-21', weekEnd: '2026-12-27', timezone: 'Asia/Ho_Chi_Minh', days: [] }), getMine: async () => ({ from: '2026-12-21', to: '2026-12-27', timezone: 'Asia/Ho_Chi_Minh', days: [] }), getDay: async () => ({ status: 'notCreated' }), create: async () => ({ id: 'schedule' }), update: async () => ({ id: 'schedule' }), remove: async () => ({ id: 'schedule' }) };
  const app = createApp({ config, dependencies: { User, authService, connectDatabase, identityProvider: { verifyAccessToken: async (token) => { if (token === 'bad') { const error = new Error('bad'); error.isOperational = true; error.statusCode = 401; throw error; } return { zaloUserId: token }; } }, scheduleService } });
  return { app, authService, users };
}

test('HTTP integration: Zalo login issues a backend JWT only to a whitelisted active user', async () => {
  const { app, authService } = fixture();
  const ok = await request(app, { method: 'POST', path: '/api/v1/auth/zalo', body: { accessToken: 'viewer-zalo' } });
  assert.equal(ok.status, 200); assert.equal(authService.verifyToken(ok.body.data.token).sub, ids.viewer);
  const denied = await request(app, { method: 'POST', path: '/api/v1/auth/zalo', body: { accessToken: 'unknown-zalo' } });
  assert.equal(denied.status, 403); assert.equal(denied.body.error.code, 'WHITELIST_DENIED');
});

test('HTTP integration: JWT RBAC blocks Viewer writes but permits schedule reads', async () => {
  const { app, authService, users } = fixture();
  const viewerToken = authService.issueToken(users[1]);
  const headers = { Authorization: `Bearer ${viewerToken}` };
  assert.equal((await request(app, { path: '/api/v1/schedules', headers })).status, 200);
  const denied = await request(app, { method: 'POST', path: '/api/v1/schedules', headers, body: { dutyDate: '2026-12-21', requiredStaffCount: 1 } });
  assert.equal(denied.status, 403); assert.equal(denied.body.error.code, 'FORBIDDEN');
});

test('HTTP integration: stale/invalid JWT is rejected and malformed JSON is a client error', async () => {
  const { app, authService, users } = fixture();
  users[1].authVersion = 1;
  const stale = authService.issueToken({ ...users[1], authVersion: 0 });
  assert.equal((await request(app, { path: '/api/v1/schedules', headers: { Authorization: `Bearer ${stale}` } })).status, 401);
  const malformed = await new Promise((resolve, reject) => { const server = app.listen(0); server.once('listening', () => { const req = http.request({ hostname: '127.0.0.1', port: server.address().port, path: '/api/v1/auth/zalo', method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { let data = ''; res.on('data', (chunk) => { data += chunk; }); res.on('end', () => server.close(() => resolve({ status: res.statusCode, body: JSON.parse(data) }))); }); req.on('error', reject); req.end('{'); }); });
  assert.equal(malformed.status, 400); assert.equal(malformed.body.error.code, 'VALIDATION_ERROR');
});

test('HTTP integration: database bootstrap failure is controlled', async () => {
  const { app } = fixture({ connectDatabase: async () => { throw new Error('connection failed'); } });
  const response = await request(app, { method: 'POST', path: '/api/v1/auth/zalo', body: { accessToken: 'viewer-zalo' } });
  assert.equal(response.status, 503);
  assert.equal(response.body.error.code, 'SERVICE_UNAVAILABLE');
});
