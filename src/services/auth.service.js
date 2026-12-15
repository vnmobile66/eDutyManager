'use strict';
const jwt = require('jsonwebtoken'); const { randomUUID } = require('crypto');
function createAuthService({ config }) { return { issueToken: (u) => jwt.sign({ authVersion: u.authVersion }, config.jwtSecret, { algorithm: 'HS256', subject: String(u._id), issuer: config.jwtIssuer, audience: config.jwtAudience, expiresIn: config.jwtExpiresIn, jwtid: randomUUID() }), verifyToken: (t) => jwt.verify(t, config.jwtSecret, { algorithms: ['HS256'], issuer: config.jwtIssuer, audience: config.jwtAudience }) }; }
module.exports = { createAuthService };
