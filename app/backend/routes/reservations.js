const express = require('express');
const { pool, writeAudit } = require('../db');

const router = express.Router();

const ACTIVE_STATUSES = ['Approved', 'Pending Approval'];

async function hasConflict(equipmentId, startTime, endTime, excludeReservationId = null) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM reservations
     WHERE equipment_id = $1 AND status = ANY($2)
       AND start_time < $3 AND end_time > $4
       AND ($5::int IS NULL OR id <> $5)`,
    [equipmentId, ACTIVE_STATUSES, endTime, startTime, excludeReservationId]
  );
  return rows[0].count > 0;
}

router.get('/api/reservations', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT r.*, e.name AS equipment_name, e.category AS equipment_category
       FROM reservations r JOIN equipment e ON e.id = r.equipment_id
       ORDER BY r.start_time DESC`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reservations' });
  }
});

router.post('/api/reservations', async (req, res) => {
  const { equipment_id, requester_name, requester_role, start_time, end_time } = req.body;
  if (!equipment_id || !requester_name || !start_time || !end_time) {
    return res.status(400).json({ error: 'Equipment, requester name, and both times are required' });
  }
  const start = new Date(start_time);
  const end = new Date(end_time);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return res.status(400).json({ error: 'Invalid start or end time' });
  }
  if (end <= start) {
    return res.status(400).json({ error: 'End time must be after start time' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: equipmentRows } = await client.query('SELECT name, status FROM equipment WHERE id = $1 FOR UPDATE', [equipment_id]);
    if (equipmentRows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Equipment not found' });
    }
    if (equipmentRows[0].status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `"${equipmentRows[0].name}" is currently under maintenance and cannot be booked` });
    }
    if (await hasConflict(equipment_id, start, end)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'That time slot overlaps an existing booking for this equipment. Please pick another time.' });
    }
    const { rows } = await client.query(
      `INSERT INTO reservations (equipment_id, requester_name, requester_role, start_time, end_time)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [equipment_id, requester_name, requester_role || 'Student', start, end]
    );
    await client.query('COMMIT');
    await writeAudit('RESERVATION_CREATED', `${requester_role || 'Student'} "${requester_name}" requested "${equipmentRows[0].name}" from ${start.toISOString()} to ${end.toISOString()}`, requester_name);
    res.status(201).json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to create reservation' });
  } finally {
    client.release();
  }
});

router.patch('/api/reservations/:id/approve', async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: existing } = await client.query(
      `SELECT r.*, e.name AS equipment_name FROM reservations r
       JOIN equipment e ON e.id = r.equipment_id WHERE r.id = $1 FOR UPDATE`,
      [req.params.id]
    );
    if (existing.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Reservation not found' });
    }
    const reservation = existing[0];
    if (reservation.status !== 'Pending Approval') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Only pending requests can be approved (current status: ${reservation.status})` });
    }
    if (await hasConflict(reservation.equipment_id, reservation.start_time, reservation.end_time, reservation.id)) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Cannot approve: another active booking now overlaps this time slot' });
    }
    const { rows } = await client.query("UPDATE reservations SET status = 'Approved' WHERE id = $1 RETURNING *", [reservation.id]);
    await client.query('COMMIT');
    await writeAudit('RESERVATION_APPROVED', `Approved reservation #${reservation.id} for "${reservation.equipment_name}" (requester: ${reservation.requester_name})`, req.get('X-User-Role') || 'Lab Engineer');
    res.json(rows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Failed to approve reservation' });
  } finally {
    client.release();
  }
});

router.patch('/api/reservations/:id/reject', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE reservations SET status = 'Rejected' WHERE id = $1 AND status = 'Pending Approval' RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(409).json({ error: 'Reservation not found or not pending' });
    await writeAudit('RESERVATION_REJECTED', `Rejected reservation #${rows[0].id} (requester: ${rows[0].requester_name})`, req.get('X-User-Role') || 'Lab Engineer');
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to reject reservation' });
  }
});

router.patch('/api/reservations/:id/cancel', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `UPDATE reservations SET status = 'Cancelled' WHERE id = $1 AND status IN ('Pending Approval', 'Approved') RETURNING *`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(409).json({ error: 'Reservation not found or cannot be cancelled' });
    await writeAudit('RESERVATION_CANCELLED', `Cancelled reservation #${rows[0].id} (requester: ${rows[0].requester_name})`, req.get('X-User-Role') || req.body.requester_name || 'User');
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel reservation' });
  }
});

module.exports = router;
