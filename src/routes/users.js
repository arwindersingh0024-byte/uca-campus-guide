const express = require('express');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/me/favourites', requireAuth, async (req, res, next) => {
  try {
    await req.user.populate('favourites');
    res.json(req.user.favourites);
  } catch (e) { next(e); }
});

router.post('/me/favourites', requireAuth, async (req, res, next) => {
  try {
    const id = String(req.body.locationId);
    const has = req.user.favourites.some((f) => String(f) === id);
    req.user.favourites = has ? req.user.favourites.filter((f) => String(f) !== id) : [...req.user.favourites, id];
    await req.user.save();
    res.json({ favourites: req.user.favourites });
  } catch (e) { next(e); }
});

module.exports = router;
