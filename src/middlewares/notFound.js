'use strict';

const AppError = require('../utils/AppError');

function notFound(req, res, next) {
  next(new AppError('Resource not found', 404, 'RESOURCE_NOT_FOUND'));
}

module.exports = notFound;
