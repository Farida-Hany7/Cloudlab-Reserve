const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const { pool, writeAudit } = require('../db');
const s3Service = require('../services/s3Service');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg'];
    cb(null, allowed.includes(file.mimetype));
  },
});

router.get('/api/equipment', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM equipment ORDER BY id');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch equipment' });
  }
});

router.post('/api/equipment', async (req, res) => {
  const { name, category, description, status } = req.body;
  if (!name || !category) {
    return res.status(400).json({ error: 'Name and category are required' });
  }
  try {
    const { rows } = await pool.query(
      'INSERT INTO equipment (name, category, description, status) VALUES ($1, $2, $3, $4) RETURNING *',
      [name, category, description || '', status || 'Available']
    );
    await writeAudit('EQUIPMENT_CREATED', `Added equipment "${name}" (${category})`, req.get('X-User-Role') || 'Lab Engineer');
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create equipment' });
  }
});

router.put('/api/equipment/:id', async (req, res) => {
  const { id } = req.params;
  const { name, category, description, status } = req.body;
  try {
    const { rows } = await pool.query(
      `UPDATE equipment SET name = COALESCE($1, name), category = COALESCE($2, category),
       description = COALESCE($3, description), status = COALESCE($4, status)
       WHERE id = $5 RETURNING *`,
      [name, category, description, status, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    await writeAudit('EQUIPMENT_UPDATED', `Updated equipment "${rows[0].name}"`, req.get('X-User-Role') || 'Lab Engineer');
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update equipment' });
  }
});

router.patch('/api/equipment/:id/status', async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  if (!['Available', 'Under Maintenance'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }
  try {
    const { rows } = await pool.query('UPDATE equipment SET status = $1 WHERE id = $2 RETURNING *', [status, id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    await writeAudit('EQUIPMENT_STATUS_CHANGED', `Set "${rows[0].name}" to ${status}`, req.get('X-User-Role') || 'Lab Engineer');
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update status' });
  }
});

router.post('/api/equipment/:id/manual', upload.single('manual'), async (req, res) => {
  if (!s3Service.isConfigured()) {
    return res.status(503).json({ error: 'Object storage is not configured. Set S3_BUCKET_NAME and ensure the LabRole instance profile is attached.' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'A manual file (PDF, PNG, or JPG) is required' });
  }
  try {
    const ext = req.file.mimetype === 'application/pdf' ? 'pdf' : req.file.mimetype.split('/')[1];
    const key = `manuals/equipment-${req.params.id}-${crypto.randomUUID()}.${ext}`;
    await s3Service.uploadManual(key, req.file.buffer, req.file.mimetype);
    const { rows } = await pool.query('UPDATE equipment SET s3_manual_key = $1 WHERE id = $2 RETURNING name', [key, req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    await writeAudit('MANUAL_UPLOADED', `Manual "${req.file.originalname}" uploaded for "${rows[0].name}"`, req.get('X-User-Role') || 'Lab Engineer');
    res.json({ s3_manual_key: key });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload manual to object storage' });
  }
});

router.get('/api/equipment/:id/manual', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT name, s3_manual_key FROM equipment WHERE id = $1', [req.params.id]);
    if (rows.length === 0 || !rows[0].s3_manual_key) {
      return res.status(404).json({ error: 'No manual available for this equipment' });
    }
    if (!s3Service.isConfigured()) {
      return res.status(503).json({ error: 'Object storage is not configured' });
    }
    const url = await s3Service.getPresignedDownloadUrl(rows[0].s3_manual_key);
    await writeAudit('MANUAL_ACCESSED', `Presigned download link generated for "${rows[0].name}"`, req.get('X-User-Role') || 'User');
    res.json({ url, expiresIn: parseInt(process.env.PRESIGNED_URL_EXPIRY || '300', 10) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate download link' });
  }
});

router.delete('/api/equipment/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('DELETE FROM equipment WHERE id = $1 RETURNING name', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Equipment not found' });
    await writeAudit('EQUIPMENT_DELETED', `Removed equipment "${rows[0].name}"`, req.get('X-User-Role') || 'Lab Engineer');
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete equipment' });
  }
});

module.exports = router;
