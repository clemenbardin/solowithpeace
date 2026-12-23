const mongoose = require('mongoose');
const { ROLES, TIME_SLOTS, ACTIVITY_TYPES, GROUP_SIZES, WEEKDAYS } = require('../constants/profile');

const userSchema = new mongoose.Schema({
  email:           { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:        { type: String, required: false },
  googleId:        { type: String, unique: true, sparse: true },
  authProvider:    { type: String, enum: ['local', 'google'], default: 'local' },
  emailVerifiedAt: { type: Date },
  name:            { type: String, required: true, trim: true },
  role:            { type: String, enum: ROLES, default: 'Voyageur' },
  avatar_initials: { type: String },
  bio:             { type: String },
  country:         { type: String },
  languages:       [{ type: String }],
  interests:       [{ type: String }],
  preferences: {
    timeSlots:     [{ type: String, enum: TIME_SLOTS }],
    activityTypes: [{ type: String, enum: ACTIVITY_TYPES }],
    groupSize:     { type: String, enum: GROUP_SIZES },
  },
  // Profil local : ville et jours habituels de disponibilité
  local: {
    city:     { type: String },
    cityKey:  { type: String },
    weekdays: [{ type: String, enum: WEEKDAYS }],
    paused:   { type: Boolean },
  },
  onboardingCompletedAt: { type: Date },
  suspendedUntil: { type: Date }, // sanctions de la modération
  bannedAt:       { type: Date },
  // Journal de consentement (CDC §8.4.2)
  consents: [{
    _id:        false,
    version:    { type: String, required: true },
    acceptedAt: { type: Date, default: Date.now },
  }],
}, { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } });

userSchema.index({ interests: 1 });
userSchema.index({ 'local.cityKey': 1 }, { sparse: true });

module.exports = mongoose.model('User', userSchema);
