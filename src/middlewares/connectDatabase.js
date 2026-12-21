'use strict';

const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { connectDatabase } = require('../config/database');

function createConnectDatabase({ mongoUri, connect = connectDatabase }) {
  return asyncHandler(async (req, res, next) => {
    try {
      await connect(mongoUri);
    } catch (error) {
      return next(new AppError('Service is not ready', 503, 'SERVICE_UNAVAILABLE'));
    }
    next();
  });
}

module.exports = { createConnectDatabase };
