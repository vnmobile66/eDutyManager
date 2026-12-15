'use strict';

const { loadEnv } = require('./src/config/env');
const { createApp } = require('./src/appFactory');

const config = loadEnv();
const app = createApp({ config });

module.exports = app;
