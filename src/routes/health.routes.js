'use strict';

const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { connectDatabase, isConnected } = require('../config/database');

function createHealthRouter({ config }) {
  const router = express.Router();

  router.get('/live', (req, res) => {
    res.status(200).json({ success: true, data: { status: 'live' }, requestId: req.requestId });
  });

  router.get('/ready', asyncHandler(async (req, res) => {
    try {
      await connectDatabase(config.mongoUri);
    } catch (error) {
      return res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Service is not ready' }, requestId: req.requestId });
    }
    if (!isConnected()) {
      return res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Service is not ready' }, requestId: req.requestId });
    }
    return res.status(200).json({ success: true, data: { status: 'ready' }, requestId: req.requestId });
  }));

  return router;
}

module.exports = createHealthRouter;
