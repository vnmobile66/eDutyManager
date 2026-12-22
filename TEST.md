'use strict';

const { loadEnv } = require('./src/config/env');
const { createApp } = require('./src/appFactory');

const config = loadEnv();
const app = createApp({ config });

module.exports = app;


'use strict';

const app = require('./app');
const { loadEnv } = require('./src/config/env');

const { port } = loadEnv();

app.listen(port, () => {
  console.log(`Duty roster API listening on port ${port}`);
});





