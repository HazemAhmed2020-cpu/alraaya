import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const meds = await prisma.medication.findMany({ where: { patientId }, orderBy: { createdAt: 'desc' } });
  res.json({ medications: meds.map(m => ({ ...m, times: JSON.parse(m.timesJson || '[]') })) });
});

router.post('/', authRequired, async (req, res) => {
  try {
    const { patient_id, name, dose_label, times, notes, active } = req.body || {};
    const patientId = patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId || !name) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id and name required' } });
    if (!(await assertPatientAccess(req, res, patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    const med = await prisma.medication.create({
      data: {
        patientId,
        name,
        doseLabel: dose_label || '',
        timesJson: JSON.stringify(Array.isArray(times) ? times : []),
        notes: notes || '',
        active: active !== false,
      }
    });
    await audit(req, { action: 'medication.created', entity: 'medication', entityId: med.id, summary: `إضافة دواء: ${name}`, meta: { patient_id: patientId } });
    res.status(201).json({ medication: { ...med, times: JSON.parse(med.timesJson) } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create medication' } });
  }
});

router.patch('/:id', authRequired, async (req, res) => {
  try {
    const med = await prisma.medication.findUnique({ where: { id: req.params.id } });
    if (!med) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Medication not found' } });
    if (!(await assertPatientAccess(req, res, med.patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    const { name, dose_label, times, notes, active } = req.body || {};
    const data = {};
    if (name !== undefined) data.name = name;
    if (dose_label !== undefined) data.doseLabel = dose_label;
    if (times !== undefined) data.timesJson = JSON.stringify(times);
    if (notes !== undefined) data.notes = notes;
    if (active !== undefined) data.active = !!active;
    const updated = await prisma.medication.update({ where: { id: med.id }, data });
    await audit(req, { action: 'medication.updated', entity: 'medication', entityId: med.id, summary: `تعديل دواء: ${updated.name}`, meta: data });
    res.json({ medication: { ...updated, times: JSON.parse(updated.timesJson) } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update medication' } });
  }
});

router.delete('/:id', authRequired, async (req, res) => {
  try {
    const med = await prisma.medication.findUnique({ where: { id: req.params.id } });
    if (!med) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Medication not found' } });
    if (!(await assertPatientAccess(req, res, med.patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    await prisma.medication.delete({ where: { id: med.id } });
    await audit(req, { action: 'medication.deleted', entity: 'medication', entityId: med.id, summary: `حذف دواء: ${med.name}`, meta: { patient_id: med.patientId } });
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to delete medication' } });
  }
});

export default router;
