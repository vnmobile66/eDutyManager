'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createApp } = require('../src/appFactory');

const config = {
  corsOrigins: [],
  // The live endpoint must not connect. Never place an Atlas URI in test source.
  mongoUri: 'mongodb://127.0.0.1:27099/duty-roster-test'
};

async function request(app, path) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    return await new Promise((resolve, reject) => {
      http.get({ hostname: '127.0.0.1', port, path }, (response) => {
        let body = '';
        response.on('data', (chunk) => { body += chunk; });
        response.on('end', () => resolve({ statusCode: response.statusCode, body: JSON.parse(body) }));
      }).on('error', reject);
    });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('live health check does not require a database', async () => {
  const response = await request(createApp({ config }), '/api/v1/health/live');
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.status, 'live');
  assert.ok(response.body.requestId);
});

test('unknown route has the standard error format', async () => {
  const response = await request(createApp({ config }), '/api/v1/unknown');
  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.body.error, { code: 'RESOURCE_NOT_FOUND', message: 'Resource not found' });
  assert.ok(response.body.requestId);
});
