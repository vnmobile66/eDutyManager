'use strict';

const mongoose = require('mongoose');
const { loadEnv } = require('../src/config/env');
const { connectDatabase } = require('../src/config/database');
const User = require('../src/models/User');

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) throw new Error(`${name} is required`);
  return value.trim();
}

async function createIfMissing({ zaloUserId, displayName, role }) {
  const existing = await User.findOne({ zaloUserId }).lean();
  if (existing) {
    console.log(`Skipped existing ${role} test user: ${zaloUserId}`);
    return;
  }

  try {
    await User.create({ zaloUserId, displayName, role, isActive: true });
    console.log(`Created ${role} test user: ${zaloUserId}`);
  } catch (error) {
    if (error && error.code === 11000) {
      console.log(`Skipped existing ${role} test user: ${zaloUserId}`);
      return;
    }
    throw error;
  }
}

async function main() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Test users may only be seeded with NODE_ENV=development');
  if (process.env.VERCEL || process.env.VERCEL_ENV) throw new Error('Test users must not be seeded on Vercel');

  const config = loadEnv();
  const adminId = required('TEST_ADMIN_ZALO_ID');
  const viewerId = required('TEST_VIEWER_ZALO_ID');
  if (adminId === viewerId) throw new Error('TEST_ADMIN_ZALO_ID and TEST_VIEWER_ZALO_ID must differ');

  await connectDatabase(config.mongoUri);
  await createIfMissing({ zaloUserId: adminId, displayName: process.env.TEST_ADMIN_DISPLAY_NAME || 'Local Test Admin', role: 'admin' });
  await createIfMissing({ zaloUserId: viewerId, displayName: process.env.TEST_VIEWER_DISPLAY_NAME || 'Local Test Viewer', role: 'viewer' });
}

main()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(async () => { await mongoose.disconnect(); });
