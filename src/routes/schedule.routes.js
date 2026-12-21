'use strict';
const express = require('express');
const authorize = require('../middlewares/authorize');
const validator = require('../validators/schedule.validator');
function createScheduleRoutes({ authenticate, controller }) {
  const router = express.Router();
  router.use(authenticate);
  router.get('/', controller.list);
  router.get('/my', controller.mine); // must precede /:date
  router.get('/:date', controller.get);
  router.post('/', authorize('admin'), validator.create, controller.create);
  router.patch('/:id', authorize('admin'), validator.update, controller.update);
  router.delete('/:id', authorize('admin'), controller.remove);
  return router;
}
module.exports = { createScheduleRoutes };
