import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const where = { patientId };
  if (req.query.test_name) where.testName = req.query.test_name;
  if (req.query.from || req.query.to) {
    where.takenAt = {};
    if (req.query.from) where.takenAt.gte = new Date(req.query.from);
    if (req.query.to) where.takenAt.lte = new Date(req.query.to);
  }
  const labs = await prisma.lab.findMany({ where, orderBy: { takenAt: 'desc' } });
  res.json({ labs });
});

router.post('/', authRequired, async (req, res) => {
  try {
    const { patient_id, test_name, value, unit, taken_at, source, confirmed } = req.body || {};
    const patientId = patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId || !test_name || value === undefined || !unit) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id, test_name, value, unit required' } });
    }
    if (!(await assertPatientAccess(req, res, patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    const src = source === 'ocr' ? 'ocr' : 'manual';
    const isConfirmed = !!confirmed;
    // Rule: do not save OCR result before confirmation
    if (src === 'ocr' && !isConfirmed) {
      return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'OCR result must be confirmed before saving' } });
    }
    const lab = await prisma.lab.create({
      data: {
        patientId,
        testName: test_name,
        value: Number(value),
        unit,
        takenAt: taken_at ? new Date(taken_at) : new Date(),
        source: src,
        confirmed: isConfirmed,
      }
    });
    await audit(req, { action: 'lab.created', entity: 'lab', entityId: lab.id, summary: `حفظ نتيجة تحليل: ${test_name} = ${value} ${unit}`, meta: { patient_id: patientId, source: src } });
    res.status(201).json({ lab });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to save lab' } });
  }
});

router.get('/series', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  const testName = req.query.test_name;
  if (!patientId || !testName) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id and test_name required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const labs = await prisma.lab.findMany({
    where: { patientId, testName },
    orderBy: { takenAt: 'asc' }
  });
  res.json({ test_name: testName, series: labs.map(l => ({ date: l.takenAt.toISOString().slice(0,10), value: l.value, unit: l.unit, id: l.id })) });
});

export default router;
