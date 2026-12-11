import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const sessions = await prisma.dialysisSession.findMany({ where: { patientId }, orderBy: { scheduledAt: 'asc' } });
  res.json({ sessions });
});

router.post('/', authRequired, async (req, res) => {
  try {
    const { patient_id, scheduled_at, location, notes, status } = req.body || {};
    const patientId = patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId || !scheduled_at) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id and scheduled_at required' } });
    if (!(await assertPatientAccess(req, res, patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    const session = await prisma.dialysisSession.create({
      data: { patientId, scheduledAt: new Date(scheduled_at), location: location || '', notes: notes || '', status: status || 'scheduled' }
    });
    await audit(req, { action: 'dialysis.created', entity: 'dialysis_session', entityId: session.id, summary: `إضافة موعد غسيل`, meta: { patient_id: patientId, scheduled_at } });
    res.status(201).json({ session });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create session' } });
  }
});

router.patch('/:id', authRequired, async (req, res) => {
  try {
    const session = await prisma.dialysisSession.findUnique({ where: { id: req.params.id } });
    if (!session) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Session not found' } });
    if (!(await assertPatientAccess(req, res, session.patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    const { scheduled_at, location, notes, status } = req.body || {};
    const data = {};
    if (scheduled_at) data.scheduledAt = new Date(scheduled_at);
    if (location !== undefined) data.location = location;
    if (notes !== undefined) data.notes = notes;
    if (status !== undefined) data.status = status;
    const updated = await prisma.dialysisSession.update({ where: { id: session.id }, data });
    await audit(req, { action: 'dialysis.updated', entity: 'dialysis_session', entityId: session.id, summary: `تعديل موعد غسيل`, meta: data });
    res.json({ session: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update session' } });
  }
});

export default router;
