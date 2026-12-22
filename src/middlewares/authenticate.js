'use strict';

const AppError = require('../utils/AppError');

function createAuthenticate({ authService, User }) {
  return async (req, res, next) => {
    const header = req.get('authorization');
    const match = /^Bearer\s+(\S+)$/i.exec(header ? header.trim() : '');
    const token = match ? match[1] : null;

    if (!token || token === 'null' || token === 'undefined') {
      return next(new AppError('Authentication is required', 401, 'AUTH_REQUIRED'));
    }

    let payload;
    try {
      payload = authService.verifyToken(token);
    } catch (error) {
      return next(new AppError('Invalid authentication token', 401, 'AUTH_INVALID'));
    }

    let user;
    try {
      user = await User.findById(payload.sub);
    } catch (error) {
      if (error.name === 'CastError') {
        return next(new AppError('Invalid authentication session', 401, 'AUTH_INVALID'));
      }
      return next(new AppError('Service is not ready', 503, 'SERVICE_UNAVAILABLE'));
    }

    if (!user || !user.isActive || user.authVersion !== payload.authVersion) {
      return next(new AppError('Invalid authentication session', 401, 'AUTH_INVALID'));
    }

    req.user = user;
    next();
  };
}

module.exports = { createAuthenticate };