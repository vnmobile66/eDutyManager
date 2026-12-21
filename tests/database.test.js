'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const databasePath = require.resolve('../src/config/database');

test('database connection initialization is shared by concurrent callers', async () => {
  const originalConnect = mongoose.connect;
  let resolveConnect;
  let connectCalls = 0;
  mongoose.connect = () => {
    connectCalls += 1;
    return new Promise((resolve) => { resolveConnect = resolve; });
  };
  delete globalThis.__dutyRosterMongoose;
  delete require.cache[databasePath];

  try {
    const { connectDatabase } = require('../src/config/database');
    const first = connectDatabase('mongodb://127.0.0.1:27099/test');
    const second = connectDatabase('mongodb://127.0.0.1:27099/test');
    assert.equal(connectCalls, 1);
    resolveConnect({ connection: mongoose.connection });
    await Promise.all([first, second]);
    assert.equal(globalThis.__dutyRosterMongoose.promise, null);
  } finally {
    mongoose.connect = originalConnect;
    delete globalThis.__dutyRosterMongoose;
    delete require.cache[databasePath];
  }
});

test('database connection failure clears the cached initialization', async () => {
  const originalConnect = mongoose.connect;
  let connectCalls = 0;
  mongoose.connect = () => {
    connectCalls += 1;
    return Promise.reject(new Error('connection failed'));
  };
  delete globalThis.__dutyRosterMongoose;
  delete require.cache[databasePath];

  try {
    const { connectDatabase } = require('../src/config/database');
    await assert.rejects(() => connectDatabase('mongodb://127.0.0.1:27099/test'), /connection failed/);
    await assert.rejects(() => connectDatabase('mongodb://127.0.0.1:27099/test'), /connection failed/);
    assert.equal(connectCalls, 2);
    assert.equal(globalThis.__dutyRosterMongoose.promise, null);
  } finally {
    mongoose.connect = originalConnect;
    delete globalThis.__dutyRosterMongoose;
    delete require.cache[databasePath];
  }
});
