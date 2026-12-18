const express = require('express');
const Category = require('../models/Category');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try { res.json(await Category.find().sort({ name: 1 })); } catch (e) { next(e); }
});

module.exports = router;
