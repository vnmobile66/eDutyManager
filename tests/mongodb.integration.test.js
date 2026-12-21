'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { connectDatabase } = require('../src/config/database');

const mongoUri = process.env.MONGODB_URI_TEST;

function databaseName(uri) {
  const parsed = new URL(uri);
  return decodeURIComponent(parsed.pathname.replace(/^\/|\/$/g, ''));
}

test('Mongoose 9 can create and read a document in MONGODB_URI_TEST', {
  skip: mongoUri ? false : 'MONGODB_URI_TEST is not set'
}, async () => {
  assert.ok(mongoUri, 'MONGODB_URI_TEST is required');
  assert.match(databaseName(mongoUri), /test/i, 'MONGODB_URI_TEST database name must include "test"');

  const collectionName = `mongoose9_${Date.now()}_${process.pid}`;
  let collection;

  try {
    await connectDatabase(mongoUri);
    collection = mongoose.connection.db.collection(collectionName);
    await collection.insertOne({ migration: 'mongoose-9' });
    const document = await collection.findOne({ migration: 'mongoose-9' });
    assert.equal(document.migration, 'mongoose-9');
  } finally {
    if (collection) await collection.drop();
    await mongoose.disconnect();
  }
});
