'use strict';

function normalizeError(error) {
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) return { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Malformed JSON request body' };
  if (error.type === 'entity.too.large') return { statusCode: 413, code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' };
  if (error.name === 'ValidationError') return { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Validation failed' };
  if (error.code === 11000) return { statusCode: 409, code: 'DUPLICATE_RESOURCE', message: 'A resource with this value already exists' };
  if (error.name === 'CastError') return { statusCode: 400, code: 'VALIDATION_ERROR', message: 'Invalid resource identifier' };
  if (error.isOperational) return error;
  return { statusCode: 500, code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected server error occurred' };
}

function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  const normalized = normalizeError(error);
  const statusCode = normalized.statusCode || 500;
  if (statusCode >= 500) {
    console.error({ requestId: req.requestId, code: normalized.code, message: error.message });
  }
  res.status(statusCode).json({
    success: false,
    error: { code: normalized.code || 'INTERNAL_SERVER_ERROR', message: normalized.message },
    requestId: req.requestId
  });
}

module.exports = errorHandler;
