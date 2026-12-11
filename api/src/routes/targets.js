import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, requireRole, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const target = await prisma.target.findUnique({ where: { patientId } });
  res.json({ targets: target ? JSON.parse(target.targetsJson) : [], patient_id: patientId });
});

router.put('/:patientId', authRequired, requireRole('doctor'), async (req, res) => {
  try {
    const { patientId } = req.params;
    const { targets } = req.body || {};
    if (!Array.isArray(targets)) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'targets array required' } });
    // validate shape
    for (const t of targets) {
      if (!t.key || t.value === undefined) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'each target needs key and value' } });
    }
    const saved = await prisma.target.upsert({
      where: { patientId },
      update: { targetsJson: JSON.stringify(targets), updatedById: req.user.id, updatedAt: new Date() },
      create: { patientId, targetsJson: JSON.stringify(targets), updatedById: req.user.id },
    });
    await audit(req, { action: 'targets.updated', entity: 'target', entityId: patientId, summary: `تحديث أهداف المريض`, meta: { patient_id: patientId, targets } });
    res.json({ targets, patient_id: patientId });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to save targets' } });
  }
});

export default router;
