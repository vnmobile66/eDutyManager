'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Schedule = require('../src/models/Schedule');
const User = require('../src/models/User');

test('Mongoose 9 preserves User and Schedule model validation', async () => {
  const actorId = new mongoose.Types.ObjectId();
  const user = new User({
    zaloUserId: 'migration-test',
    displayName: 'Migration Test',
    role: 'viewer',
    isActive: true
  });
  await user.validate();

  const schedule = new Schedule({
    dutyDate: '2026-12-21',
    requiredStaffCount: 2,
    assignedUsers: [actorId],
    createdBy: actorId,
    updatedBy: actorId
  });
  await schedule.validate();
  assert.equal(schedule.dutyDate, '2026-12-21');

  const sunday = new Schedule({
    dutyDate: '2026-12-20',
    requiredStaffCount: 1,
    createdBy: actorId,
    updatedBy: actorId
  });
  await assert.rejects(() => sunday.validate(), /Monday through Saturday/);
});
