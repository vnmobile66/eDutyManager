'use strict';

const app = require('./app');
const { loadEnv } = require('./src/config/env');

const { port } = loadEnv();

app.listen(port, () => {
  console.log(`Duty roster API listening on port ${port}`);
});
