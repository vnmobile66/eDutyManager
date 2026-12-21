'use strict';
const mongoose = require('mongoose');
const { parseDate, isSunday } = require('../utils/dutyDate');

const schema = new mongoose.Schema({
  dutyDate: { type: String, required: true, validate: { validator: (value) => Boolean(parseDate(value)) && !isSunday(value), message: 'dutyDate must be a valid Monday through Saturday date' } },
  requiredStaffCount: { type: Number, required: true, min: 1, validate: { validator: Number.isInteger, message: 'requiredStaffCount must be a positive integer' } },
  assignedUsers: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], default: [], index: true },
  note: { type: String, trim: true, maxlength: 2000 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true, versionKey: false });
schema.index({ dutyDate: 1 }, { unique: true });
schema.path('assignedUsers').validate((users) => new Set(users.map(String)).size === users.length, 'assignedUsers must not contain duplicates');
module.exports = mongoose.models.Schedule || mongoose.model('Schedule', schema);
