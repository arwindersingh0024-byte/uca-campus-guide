require('dotenv').config();
const os = require('os');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const Location = require('./models/Location');
const { seed, ensureAdmin } = require('./seed');

const PORT = process.env.PORT || 4000;

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address;
  }
  return 'localhost';
}

(async () => {
  await connectDB();
  if ((await Location.countDocuments()) === 0) {
    console.log('Empty database: loading sample UCA Farnham data...');
    await seed({ wipe: false });
  } else {
    await ensureAdmin();
  }
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`\nUCA Campus Guide API running`);
    console.log(`  Admin panel: http://localhost:${PORT}/admin`);
    console.log(`  API docs:    http://localhost:${PORT}/api-docs`);
    console.log(`  For the phone app use: http://${lanAddress()}:${PORT}\n`);
  });
})().catch((e) => { console.error(e); process.exit(1); });

const shutdown = async () => { await disconnectDB(); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
