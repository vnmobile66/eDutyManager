'use strict';
const AppError = require('../utils/AppError');
const createFields = ['dutyDate', 'requiredStaffCount', 'assignedUsers', 'note'];
function bodyIsObject(req) { return req.body && typeof req.body === 'object' && !Array.isArray(req.body); }
function validateKeys(fields, requireField) { return (req, res, next) => { if (!bodyIsObject(req) || (requireField && Object.keys(req.body).length === 0) || Object.keys(req.body).some((key) => !fields.includes(key))) return next(new AppError('Invalid schedule payload', 400, 'VALIDATION_ERROR')); return next(); }; }
module.exports = { create: validateKeys(createFields, true), update: validateKeys(createFields, true) };
