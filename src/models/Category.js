const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    icon: { type: String, default: 'map-marker' },
    colour: { type: String, default: '#111111' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
