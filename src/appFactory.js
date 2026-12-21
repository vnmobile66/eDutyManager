'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { API_PREFIX, JSON_BODY_LIMIT } = require('./config/constants');
const requestId = require('./middlewares/requestId');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const { createConnectDatabase } = require('./middlewares/connectDatabase');
const createHealthRouter = require('./routes/health.routes');
const AppError = require('./utils/AppError');
const User = require('./models/User'); const { createAuthService } = require('./services/auth.service'); const { createZaloIdentityProvider } = require('./services/zaloIdentityProvider'); const { createZaloAuthService } = require('./services/zaloAuthService'); const { createUserService } = require('./services/user.service'); const { createAuthenticate } = require('./middlewares/authenticate'); const { createRateLimiter } = require('./middlewares/rateLimiter'); const { createAuthController } = require('./controllers/auth.controller'); const { createUserController } = require('./controllers/user.controller'); const { createAuthRoutes } = require('./routes/auth.routes'); const { createAdminRoutes } = require('./routes/admin.routes');
const Schedule = require('./models/Schedule'); const { createScheduleService } = require('./services/schedule.service'); const { createScheduleController } = require('./controllers/schedule.controller'); const { createScheduleRoutes } = require('./routes/schedule.routes');

function createCorsOptions(config) {
  return {
    credentials: false,
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError('Origin is not allowed', 403, 'CORS_ORIGIN_DENIED'));
    }
  };
}

function createApp({ config, dependencies = {} }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  app.use(cors(createCorsOptions(config)));
  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  const connectDatabase = createConnectDatabase({
    mongoUri: config.mongoUri,
    connect: dependencies.connectDatabase
  });
  const userModel=dependencies.User||User, scheduleModel=dependencies.Schedule||Schedule, authService=dependencies.authService||createAuthService({config});
  const zaloAuthService=dependencies.zaloAuthService||createZaloAuthService({config,User:userModel,identityProvider:dependencies.identityProvider||createZaloIdentityProvider({config}),authService});
  const authController=createAuthController({zaloAuthService}), userController=createUserController({userService:createUserService({User:userModel})});
  const scheduleController=createScheduleController({scheduleService:dependencies.scheduleService||createScheduleService({Schedule:scheduleModel,User:userModel,config})});
  app.use(`${API_PREFIX}/auth`, connectDatabase, createAuthRoutes({controller:authController,rateLimiter:createRateLimiter({windowMs:config.loginRateWindowMs,max:config.loginRateMax})}));
  app.use(`${API_PREFIX}/admin`, connectDatabase, createAdminRoutes({authenticate:createAuthenticate({authService,User:userModel}),controller:userController}));
  app.use(`${API_PREFIX}/schedules`, connectDatabase, createScheduleRoutes({authenticate:createAuthenticate({authService,User:userModel}),controller:scheduleController}));
  app.use(`${API_PREFIX}/health`, createHealthRouter({ config }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
