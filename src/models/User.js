'use strict';
const mongoose = require('mongoose');
const schema = new mongoose.Schema({ zaloUserId: { type: String, required: true, unique: true, index: true, trim: true }, displayName: { type: String, required: true, trim: true }, avatarUrl: String, role: { type: String, enum: ['admin', 'viewer'], default: 'viewer' }, isActive: { type: Boolean, default: true }, authVersion: { type: Number, default: 0 }, lastLoginAt: Date }, { timestamps: true, versionKey: false });
module.exports = mongoose.models.User || mongoose.model('User', schema);
