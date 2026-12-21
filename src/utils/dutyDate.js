'use strict';

const DUTY_TIMEZONE = 'Asia/Ho_Chi_Minh';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function parseDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const probe = new Date(Date.UTC(year, month - 1, day));
  return probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day
    ? { year, month, day } : null;
}

function assertDate(value) { if (!parseDate(value)) { const error = new Error('Invalid calendar date; use YYYY-MM-DD'); error.code = 'INVALID_DATE'; throw error; } return value; }
function asUtc(value) { const date = parseDate(value); return new Date(Date.UTC(date.year, date.month - 1, date.day)); }
function formatUtc(date) { return date.toISOString().slice(0, 10); }
function addDays(value, days) { const date = asUtc(value); date.setUTCDate(date.getUTCDate() + days); return formatUtc(date); }
function dayOfWeek(value) { return asUtc(value).getUTCDay(); } // 0 Sunday through 6 Saturday, based on calendar parts
function isSunday(value) { return dayOfWeek(value) === 0; }
function weekBounds(value) { assertDate(value); const offset = (dayOfWeek(value) + 6) % 7; const weekStart = addDays(value, -offset); return { weekStart, weekEnd: addDays(weekStart, 6) }; }
function todayInTimezone(timezone = DUTY_TIMEZONE) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const value = Object.fromEntries(parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}
function daysInWeek(value) { const { weekStart, weekEnd } = weekBounds(value); return Array.from({ length: 7 }, (_, index) => addDays(weekStart, index)).map((date) => ({ date, dayOfWeek: dayOfWeek(date), isSunday: isSunday(date), weekStart, weekEnd })); }

module.exports = { DUTY_TIMEZONE, parseDate, assertDate, addDays, dayOfWeek, isSunday, weekBounds, todayInTimezone, daysInWeek };
