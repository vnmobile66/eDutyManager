'use strict';
const asyncHandler = require('../utils/asyncHandler');
function createScheduleController({ scheduleService }) {
  return {
    list: asyncHandler(async (req, res) => res.json({ success: true, data: await scheduleService.getWeek(req.query.week, req.user._id), requestId: req.requestId })),
    mine: asyncHandler(async (req, res) => res.json({ success: true, data: await scheduleService.getMine(req.user._id, req.query), requestId: req.requestId })),
    get: asyncHandler(async (req, res) => res.json({ success: true, data: await scheduleService.getDay(req.params.date, req.user._id), requestId: req.requestId })),
    create: asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await scheduleService.create(req.body, req.user._id), requestId: req.requestId })),
    update: asyncHandler(async (req, res) => res.json({ success: true, data: await scheduleService.update(req.params.id, req.body, req.user._id), requestId: req.requestId })),
    remove: asyncHandler(async (req, res) => res.json({ success: true, data: await scheduleService.remove(req.params.id), requestId: req.requestId }))
  };
}
module.exports = { createScheduleController };
