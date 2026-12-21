'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../src/utils/dutyDate');

test('calendar dates validate real dates and weeks always start Monday', () => {
  assert.equal(dates.parseDate('2028-02-29').day, 29);
  assert.equal(dates.parseDate('2027-02-29'), null);
  assert.deepEqual(dates.weekBounds('2027-01-01'), { weekStart: '2026-12-28', weekEnd: '2027-01-03' });
  assert.equal(dates.isSunday('2026-12-20'), true);
  assert.equal(dates.daysInWeek('2026-12-31').length, 7);
  assert.equal(dates.daysInWeek('2026-12-31')[0].date, '2026-12-28');
});
