'use strict';
const test=require('node:test');const assert=require('node:assert/strict');const {createZaloAuthService}=require('../src/services/zaloAuthService');const {createAuthService}=require('../src/services/auth.service');const {loadEnv}=require('../src/config/env');const config={jwtSecret:'x'.repeat(40),jwtIssuer:'i',jwtAudience:'a',jwtExpiresIn:'1h',devAuthBypass:false};function user(o={}){return Object.assign({_id:'507f1f77bcf86cd799439011',zaloUserId:'z1',displayName:'A',role:'viewer',isActive:true,authVersion:0,save:async function(){this.saved=true;}},o)}
const { createAuthenticate } = require('../src/middlewares/authenticate');
test('verified Zalo identity plus whitelist issues backend JWT',async()=>{const u=user(),auth=createAuthService({config}),s=createZaloAuthService({config,User:{findOne:async()=>u},identityProvider:{verifyAccessToken:async()=>({zaloUserId:'z1'})},authService:auth});const out=await s.login({accessToken:'real'});assert.equal(auth.verifyToken(out.token).sub,String(u._id));});
test('invalid Zalo token is not issued a JWT',async()=>{const s=createZaloAuthService({config,User:{},identityProvider:{verifyAccessToken:async()=>{const e=new Error();e.isOperational=true;e.statusCode=401;throw e;}},authService:{}});await assert.rejects(()=>s.login({accessToken:'bad'}));});
test('unwhitelisted and inactive users are denied',async()=>{const p={verifyAccessToken:async()=>({zaloUserId:'z1'})};await assert.rejects(()=>createZaloAuthService({config,User:{findOne:async()=>null},identityProvider:p,authService:{}}).login({accessToken:'x'}));await assert.rejects(()=>createZaloAuthService({config,User:{findOne:async()=>user({isActive:false})},identityProvider:p,authService:{}}).login({accessToken:'x'}));});
test('development bypass configuration is fail-closed',()=>{const b={MONGODB_URI:'mongodb://x',JWT_SECRET:'x'.repeat(32),DEV_AUTH_BYPASS:'true',DEV_AUTH_BYPASS_KEY:'x'.repeat(32)};assert.throws(()=>loadEnv({...b,NODE_ENV:'production'}));assert.throws(()=>loadEnv({...b,NODE_ENV:'development',VERCEL:'1'}));assert.doesNotThrow(()=>loadEnv({...b,NODE_ENV:'development'}));});

test('authentication database failure is returned as service unavailable', async () => {
  const authenticate = createAuthenticate({
    authService: { verifyToken: () => ({ sub: '507f1f77bcf86cd799439011', authVersion: 0 }) },
    User: { findById: async () => { throw new Error('database unavailable'); } }
  });
  let error;
  await authenticate({ get: () => 'Bearer token' }, {}, (nextError) => { error = nextError; });
  assert.equal(error.statusCode, 503);
  assert.equal(error.code, 'SERVICE_UNAVAILABLE');
});
