'use strict';

const mongoose = require('mongoose');

const CACHE_KEY = '__dutyRosterMongoose';
const cache = globalThis[CACHE_KEY] || (globalThis[CACHE_KEY] = { connection: null, promise: null });

function isConnected() {
  return mongoose.connection.readyState === 1;
}

async function connectDatabase(mongoUri) {
  if (isConnected()) {
    cache.connection = mongoose.connection;
    return cache.connection;
  }

  if (!cache.promise) {
    const pending = mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      connectTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      maxPoolSize: 5,
      minPoolSize: 0,
      maxIdleTimeMS: 30000
    }).then((mongooseInstance) => {
      cache.connection = mongooseInstance.connection;
      return cache.connection;
    }).catch((error) => {
      cache.connection = null;
      throw error;
    });
    cache.promise = pending;
    pending.finally(() => {
      if (cache.promise === pending) cache.promise = null;
    }).catch(() => {});
  }

  return cache.promise;
}

function databaseStatus() {
  return isConnected() ? 'connected' : 'disconnected';
}

module.exports = { connectDatabase, databaseStatus, isConnected };
