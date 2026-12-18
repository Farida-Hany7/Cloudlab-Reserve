const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS equipment (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  category VARCHAR(80) NOT NULL,
  description TEXT,
  status VARCHAR(40) NOT NULL DEFAULT 'Available',
  s3_manual_key VARCHAR(255) NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id SERIAL PRIMARY KEY,
  equipment_id INTEGER NOT NULL REFERENCES equipment(id) ON DELETE CASCADE,
  requester_name VARCHAR(120) NOT NULL,
  requester_role VARCHAR(40) NOT NULL DEFAULT 'Student',
  start_time TIMESTAMP NOT NULL,
  end_time TIMESTAMP NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'Pending Approval',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  action VARCHAR(60) NOT NULL,
  details TEXT NOT NULL,
  actor VARCHAR(120) NOT NULL,
  timestamp TIMESTAMP DEFAULT NOW()
);
`;

async function writeAudit(action, details, actor) {
  await pool.query(
    'INSERT INTO audit_logs (action, details, actor) VALUES ($1, $2, $3)',
    [action, details, actor]
  );
}

async function seedIfEmpty() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM equipment');
  if (rows[0].count > 0) return;

  const equipmentSeed = [
    ['Digital Oscilloscope', 'Electronics', '4-channel 200 MHz mixed-signal oscilloscope for waveform capture and circuit analysis.', 'Available'],
    ['Arbitrary Function Generator', 'Electronics', 'Dual-channel 80 MHz function generator with arbitrary waveform editing and sweep modes.', 'Available'],
    ['Soldering & Rework Station', 'Electronics', 'Temperature-controlled soldering and hot-air rework station with ESD protection.', 'Under Maintenance'],
    ['FPGA Development Board', 'Embedded', 'Zynq-7000 SoC development board with dual ARM cores, HDMI, and gigabit Ethernet.', 'Available'],
    ['Benchtop DC Power Supply', 'Power', 'Programmable 3-channel DC power supply, 0-32V / 0-6A with remote sensing and output tracking.', 'Available'],
    ['Logic Analyzer', 'Embedded', '34-channel 100 MHz logic analyzer with protocol decoding for I2C, SPI, UART, and CAN.', 'Available'],
  ];

  const ids = [];
  for (const [name, category, description, status] of equipmentSeed) {
    const { rows } = await pool.query(
      'INSERT INTO equipment (name, category, description, status) VALUES ($1, $2, $3, $4) RETURNING id',
      [name, category, description, status]
    );
    ids.push(rows[0].id);
  }

  const now = new Date();
  const day = (offset, hour) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };

  await pool.query(
    `INSERT INTO reservations (equipment_id, requester_name, requester_role, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, $5, $6), ($7, $8, $9, $10, $11, $12)`,
    [
      ids[0], 'Sarah Chen', 'Student', day(1, 9), day(1, 11), 'Pending Approval',
      ids[3], 'Prof. Michael Torres', 'Faculty', day(2, 14), day(2, 16), 'Approved',
    ]
  );

  await writeAudit(
    'SEED_DATA',
    'Database initialized with 6 lab equipment items and 2 sample reservations',
    'system'
  );
}

async function initDb() {
  await pool.query(SCHEMA_SQL);
  await seedIfEmpty();
}

module.exports = { pool, initDb, writeAudit };
