const express = require('express');
const { pool } = require('../db');

const router = express.Router();

router.get('/api/audit-logs', async (req, res) => {
  try {
    const { action } = req.query;
    const { rows } = action
      ? await pool.query('SELECT * FROM audit_logs WHERE action = $1 ORDER BY timestamp DESC', [action])
      : await pool.query('SELECT * FROM audit_logs ORDER BY timestamp DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

module.exports = router;
