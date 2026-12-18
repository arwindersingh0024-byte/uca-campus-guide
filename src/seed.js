require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('./config/db');
const Category = require('./models/Category');
const Location = require('./models/Location');
const Event = require('./models/Event');
const User = require('./models/User');
const data = require('./seed-data');

async function seed({ wipe = true } = {}) {
  if (wipe) await Promise.all([Category.deleteMany(), Location.deleteMany(), Event.deleteMany()]);
  await Category.insertMany(data.categories);
  const locs = await Location.insertMany(data.locations.map((l) => ({ campus: 'farnham', photos: [], ...l })));
  const byName = Object.fromEntries(locs.map((l) => [l.name, l._id]));
  await Event.insertMany(data.events.map(({ locationName, ...e }) => ({ ...e, location: byName[locationName] })));
  await ensureAdmin();
  console.log(`Seeded ${data.categories.length} categories, ${locs.length} locations, ${data.events.length} events.`);
}

async function ensureAdmin() {
  const email = (process.env.ADMIN_EMAIL || 'admin@uca.test').toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!password) { console.warn('ADMIN_PASSWORD not set in .env: no admin account created.'); return; }
  const passwordHash = await bcrypt.hash(password, 10);
  await User.findOneAndUpdate({ email }, { name: 'UCA Admin', email, passwordHash, role: 'admin' }, { upsert: true });
  console.log('Admin account ready:', email);
}

if (require.main === module) {
  connectDB()
    .then(() => seed())
    .then(disconnectDB)
    .then(() => process.exit(0))
    .catch((e) => { console.error(e); process.exit(1); });
}

module.exports = { seed, ensureAdmin };
