const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    campus: { type: String, default: 'farnham', index: true },
    category: { type: String, required: true, index: true },
    shortDescription: { type: String, default: '' },
    description: { type: String, default: '' },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    floors: { type: Number, default: 1 },
    openingHours: { type: String, default: '' },
    facilities: [{ type: String }],
    photos: [{ type: String }],
    accessible: { type: Boolean, default: true },
  },
  { timestamps: true }
);

locationSchema.index({ name: 'text', description: 'text', facilities: 'text' });

module.exports = mongoose.model('Location', locationSchema);
