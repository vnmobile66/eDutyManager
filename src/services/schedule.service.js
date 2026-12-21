'use strict';
const mongoose = require('mongoose');
const AppError = require('../utils/AppError');
const dates = require('../utils/dutyDate');

function createScheduleService({ Schedule, User, config = {} }) {
  const maxStaffPerDay = Number.isInteger(config.maxStaffPerDay) ? config.maxStaffPerDay : 100;
  const timezone = config.dutyTimezone || dates.DUTY_TIMEZONE;
  const publicUser = '_id displayName avatarUrl';
  const idOf = (value) => String(value && (value._id || value));
  const fail = (message, statusCode = 400, code = 'VALIDATION_ERROR') => { throw new AppError(message, statusCode, code); };
  function validateDate(value) { if (!dates.parseDate(value)) fail('dutyDate must be a real date in YYYY-MM-DD format'); if (dates.isSunday(value)) fail('Sunday is a fixed day off and cannot have a schedule'); }
  function validateCount(value) { if (!Number.isInteger(value) || value < 1 || value > maxStaffPerDay) fail(`requiredStaffCount must be a positive integer up to ${maxStaffPerDay}`); }
  function validateNote(value) { if (value !== undefined && (typeof value !== 'string' || value.length > 2000)) fail('note must be a string up to 2000 characters'); }
  function validateAssignedShape(users) { if (!Array.isArray(users)) fail('assignedUsers must be an array'); if (users.some((id) => typeof id !== 'string' || !mongoose.isValidObjectId(id))) fail('assignedUsers contains an invalid user id'); if (new Set(users.map(String)).size !== users.length) fail('assignedUsers must not contain duplicates'); }
  async function validateAssignment(users, count) {
    validateAssignedShape(users);
    if (users.length > count) fail('assignedUsers cannot exceed requiredStaffCount');
    if (!users.length) return;
    const eligible = await User.find({ _id: { $in: users }, isActive: true }).select('_id');
    if (eligible.length !== users.length) fail('Every assigned user must exist, be active, and be whitelisted', 403, 'ASSIGNEE_NOT_ELIGIBLE');
  }
  function computed(schedule, currentUserId) {
    const assignedUsers = schedule.assignedUsers || [];
    const assignedCount = assignedUsers.length;
    const requiredStaffCount = schedule.requiredStaffCount;
    return { id: idOf(schedule), dutyDate: schedule.dutyDate, requiredStaffCount, assignedUsers, assignedCount, remainingCount: requiredStaffCount - assignedCount, note: schedule.note || '', status: assignedCount === 0 ? 'unassigned' : assignedCount === requiredStaffCount ? 'fullyAssigned' : 'partiallyAssigned', isMine: Boolean(currentUserId && assignedUsers.some((user) => idOf(user) === String(currentUserId))) };
  }
  function emptyDay(date, currentUserId) { if (dates.isSunday(date)) return { date, dayOfWeek: dates.dayOfWeek(date), status: 'dayOff', requiredStaffCount: 0, assignedUsers: [], assignedCount: 0, remainingCount: 0, note: '', isMine: false }; return { date, dayOfWeek: dates.dayOfWeek(date), status: 'notCreated', requiredStaffCount: null, assignedUsers: [], assignedCount: 0, remainingCount: null, note: '', isMine: false }; }
  async function findPopulated(query) { return Schedule.find(query).populate('assignedUsers', publicUser); }
  async function getDay(date, currentUserId) { if (!dates.parseDate(date)) fail('date must be a real date in YYYY-MM-DD format'); if (dates.isSunday(date)) return emptyDay(date, currentUserId); const schedule = await Schedule.findOne({ dutyDate: date }).populate('assignedUsers', publicUser); return schedule ? { ...computed(schedule, currentUserId), date, dayOfWeek: dates.dayOfWeek(date) } : emptyDay(date, currentUserId); }
  async function getWeek(week, currentUserId) { const selected = week || dates.todayInTimezone(timezone); if (!dates.parseDate(selected)) fail('week must be a real date in YYYY-MM-DD format'); const { weekStart, weekEnd } = dates.weekBounds(selected); const schedules = await findPopulated({ dutyDate: { $gte: weekStart, $lte: weekEnd } }); const byDate = new Map(schedules.map((item) => [item.dutyDate, item])); return { weekStart, weekEnd, timezone, days: dates.daysInWeek(selected).map(({ date }) => { const item = byDate.get(date); return item ? { ...computed(item, currentUserId), date, dayOfWeek: dates.dayOfWeek(date) } : emptyDay(date, currentUserId); }) }; }
  async function getMine(currentUserId, query = {}) { let from; let to; if (query.week !== undefined) { if (query.from !== undefined || query.to !== undefined) fail('Use either week or from/to, not both'); if (!dates.parseDate(query.week)) fail('week must be a real date in YYYY-MM-DD format'); ({ weekStart: from, weekEnd: to } = dates.weekBounds(query.week)); } else if (query.from !== undefined || query.to !== undefined) { if (!dates.parseDate(query.from) || !dates.parseDate(query.to) || query.from > query.to) fail('from and to must be valid dates with from no later than to'); ({ from, to } = query); } else ({ weekStart: from, weekEnd: to } = dates.weekBounds(dates.todayInTimezone(timezone)));
    const schedules = await findPopulated({ assignedUsers: currentUserId, dutyDate: { $gte: from, $lte: to } }); return { from, to, timezone, days: schedules.sort((a, b) => a.dutyDate.localeCompare(b.dutyDate)).map((item) => ({ ...computed(item, currentUserId), date: item.dutyDate, dayOfWeek: dates.dayOfWeek(item.dutyDate) })) };
  }
  async function create(input, actorId) { validateDate(input.dutyDate); validateCount(input.requiredStaffCount); validateNote(input.note); const users = input.assignedUsers === undefined ? [] : input.assignedUsers; await validateAssignment(users, input.requiredStaffCount); try { const schedule = await Schedule.create({ dutyDate: input.dutyDate, requiredStaffCount: input.requiredStaffCount, assignedUsers: users, note: input.note, createdBy: actorId, updatedBy: actorId }); await schedule.populate('assignedUsers', publicUser); return computed(schedule, actorId); } catch (error) { if (error && error.code === 11000) fail('A schedule already exists for this date', 409, 'SCHEDULE_DATE_CONFLICT'); throw error; } }
  async function update(id, input, actorId) { if (!mongoose.isValidObjectId(id)) fail('Invalid schedule identifier'); const schedule = await Schedule.findById(id); if (!schedule) fail('Schedule not found', 404, 'RESOURCE_NOT_FOUND'); const finalValue = { dutyDate: input.dutyDate === undefined ? schedule.dutyDate : input.dutyDate, requiredStaffCount: input.requiredStaffCount === undefined ? schedule.requiredStaffCount : input.requiredStaffCount, assignedUsers: input.assignedUsers === undefined ? schedule.assignedUsers.map(idOf) : input.assignedUsers, note: input.note === undefined ? schedule.note : input.note }; validateDate(finalValue.dutyDate); validateCount(finalValue.requiredStaffCount); validateNote(finalValue.note); await validateAssignment(finalValue.assignedUsers, finalValue.requiredStaffCount); Object.assign(schedule, finalValue, { updatedBy: actorId }); try { await schedule.save(); await schedule.populate('assignedUsers', publicUser); return computed(schedule, actorId); } catch (error) { if (error && error.code === 11000) fail('A schedule already exists for this date', 409, 'SCHEDULE_DATE_CONFLICT'); throw error; } }
  async function remove(id) { if (!mongoose.isValidObjectId(id)) fail('Invalid schedule identifier'); const schedule = await Schedule.findByIdAndDelete(id); if (!schedule) fail('Schedule not found', 404, 'RESOURCE_NOT_FOUND'); return { id: String(schedule._id) }; }
  return { getWeek, getDay, getMine, create, update, remove };
}
module.exports = { createScheduleService };
