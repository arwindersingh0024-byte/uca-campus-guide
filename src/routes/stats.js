const express = require('express');
const Location = require('../models/Location');
const Event = require('../models/Event');
const User = require('../models/User');
const Category = require('../models/Category');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const [locations, events, users, categories, photos] = await Promise.all([
      Location.countDocuments(),
      Event.countDocuments(),
      User.countDocuments({ role: 'student' }),
      Category.countDocuments(),
      Location.aggregate([{ $project: { n: { $size: '$photos' } } }, { $group: { _id: null, total: { $sum: '$n' } } }]),
    ]);
    const byCategory = await Location.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]);
    res.json({ locations, events, students: users, categories, photos: photos[0]?.total || 0, byCategory });
  } catch (e) { next(e); }
});

module.exports = router;
