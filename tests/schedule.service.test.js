'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createScheduleService } = require('../src/services/schedule.service');

const admin = '507f1f77bcf86cd799439011';
const userA = '507f1f77bcf86cd799439012';
const userB = '507f1f77bcf86cd799439013';
function chain(value) { return { select: async () => value, populate: async () => value }; }
function fixture() {
  const records = [];
  const Schedule = {
    async create(input) { const record = { ...input, _id: `507f1f77bcf86cd7994390${20 + records.length}`, populate: async function () { this.assignedUsers = this.assignedUsers.map((id) => ({ _id: id, displayName: id === userA ? 'A' : 'B' })); return this; }, save: async function () { return this; } }; records.push(record); return record; },
    find(query) { const result = records.filter((record) => (!query.dutyDate || (record.dutyDate >= query.dutyDate.$gte && record.dutyDate <= query.dutyDate.$lte)) && (!query.assignedUsers || record.assignedUsers.some((id) => String(id._id || id) === String(query.assignedUsers)))); return { populate: async () => result.map((record) => ({ ...record, assignedUsers: record.assignedUsers.map((id) => typeof id === 'string' ? { _id: id, displayName: id === userA ? 'A' : 'B' } : id) })) }; },
    findOne(query) { const found = records.find((record) => record.dutyDate === query.dutyDate); return { populate: async () => found && ({ ...found, assignedUsers: found.assignedUsers.map((id) => typeof id === 'string' ? { _id: id, displayName: id === userA ? 'A' : 'B' } : id) }) }; },
    async findById(id) { return records.find((record) => String(record._id) === String(id)) || null; },
    async findByIdAndDelete(id) { const index = records.findIndex((record) => String(record._id) === String(id)); return index < 0 ? null : records.splice(index, 1)[0]; }
  };
  const User = { find(query) { const valid = new Set([userA, userB]); return chain(query._id.$in.filter((id) => valid.has(id)).map((id) => ({ _id: id }))); } };
  return { service: createScheduleService({ Schedule, User, config: { maxStaffPerDay: 4, dutyTimezone: 'Asia/Ho_Chi_Minh' } }), records };
}

test('weekly output contains seven calendar days, including Sunday dayOff and absent days', async () => {
  const { service } = fixture();
  await service.create({ dutyDate: '2026-12-21', requiredStaffCount: 2, assignedUsers: [userA], note: 'x' }, admin);
  const out = await service.getWeek('2026-12-22', userA);
  assert.equal(out.weekStart, '2026-12-21'); assert.equal(out.days.length, 7);
  assert.equal(out.days[0].status, 'partiallyAssigned'); assert.equal(out.days[0].isMine, true);
  assert.equal(out.days[1].status, 'notCreated'); assert.equal(out.days[6].status, 'dayOff');
});

test('creation permits partial assignment but prevents Sunday, duplicates, ineligible people and excess', async () => {
  const { service } = fixture();
  await assert.rejects(() => service.create({ dutyDate: '2026-12-20', requiredStaffCount: 1, assignedUsers: [] }, admin), /Sunday/);
  await assert.rejects(() => service.create({ dutyDate: '2026-12-21', requiredStaffCount: 1, assignedUsers: [userA, userA] }, admin), /duplicates/);
  await assert.rejects(() => service.create({ dutyDate: '2026-12-21', requiredStaffCount: 1, assignedUsers: [userB, userA] }, admin), /exceed/);
  await assert.rejects(() => service.create({ dutyDate: '2026-12-21', requiredStaffCount: 1, assignedUsers: ['507f1f77bcf86cd799439099'] }, admin), /whitelisted/);
  const created = await service.create({ dutyDate: '2026-12-21', requiredStaffCount: 3, assignedUsers: [userA] }, admin);
  assert.equal(created.status, 'partiallyAssigned'); assert.equal(created.remainingCount, 2);
});

test('partial PATCH validates the final state and my schedule never accepts a supplied user id', async () => {
  const { service } = fixture();
  const created = await service.create({ dutyDate: '2026-12-21', requiredStaffCount: 2, assignedUsers: [userA, userB] }, admin);
  await assert.rejects(() => service.update(created.id, { requiredStaffCount: 1 }, admin), /cannot exceed/);
  const updated = await service.update(created.id, { requiredStaffCount: 1, assignedUsers: [userA] }, admin);
  assert.equal(updated.status, 'fullyAssigned');
  const mine = await service.getMine(userA, { week: '2026-12-21', userId: userB });
  assert.equal(mine.days.length, 1); assert.equal(mine.days[0].isMine, true);
});
