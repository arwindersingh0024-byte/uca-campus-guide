const express = require('express');
const fs = require('fs');
const path = require('path');
const Location = require('../models/Location');
const upload = require('../middleware/upload');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.campus) filter.campus = req.query.campus;
    if (req.query.category) filter.category = req.query.category;
    res.json(await Location.find(filter).sort({ name: 1 }));
  } catch (e) { next(e); }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json([]);
    const rx = new RegExp(escapeRegex(q), 'i');
    const filter = { $or: [{ name: rx }, { description: rx }, { shortDescription: rx }, { facilities: rx }, { category: rx }] };
    if (req.query.campus) filter.campus = req.query.campus;
    res.json(await Location.find(filter).limit(30));
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const loc = await Location.findById(req.params.id);
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    res.json(loc);
  } catch (e) { next(e); }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try { res.status(201).json(await Location.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const loc = await Location.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    res.json(loc);
  } catch (e) { next(e); }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const loc = await Location.findByIdAndDelete(req.params.id);
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});

router.post('/:id/photos', requireAuth, requireAdmin, upload.array('photos', 10), async (req, res, next) => {
  try {
    const loc = await Location.findById(req.params.id);
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    loc.photos.push(...req.files.map((f) => `/uploads/${f.filename}`));
    await loc.save();
    res.json(loc);
  } catch (e) { next(e); }
});

router.delete('/:id/photos', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const loc = await Location.findById(req.params.id);
    if (!loc) return res.status(404).json({ message: 'Location not found' });
    const photo = req.body.photo;
    loc.photos = loc.photos.filter((p) => p !== photo);
    await loc.save();
    if (photo?.startsWith('/uploads/')) {
      fs.unlink(path.join(__dirname, '..', '..', 'uploads', path.basename(photo)), () => {});
    }
    res.json(loc);
  } catch (e) { next(e); }
});

module.exports = router;
