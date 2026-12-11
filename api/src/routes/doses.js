import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.post('/log', authRequired, async (req, res) => {
  try {
    const { medication_id, scheduled_at, status, patient_id } = req.body || {};
    if (!medication_id || !scheduled_at || !status) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'medication_id, scheduled_at, status required' } });
    }
    if (!['taken', 'missed', 'snoozed'].includes(status)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'invalid status' } });
    }
    const med = await prisma.medication.findUnique({ where: { id: medication_id } });
    if (!med) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Medication not found' } });
    const patientId = patient_id || med.patientId;
    if (!(await assertPatientAccess(req, res, patientId, { needEdit: req.user.role === 'caregiver' }))) return;

    // Upsert-like behavior: one log per med+scheduled_at (latest wins by creating new row; we keep history by allowing multiple)
    const log = await prisma.doseLog.create({
      data: {
        medicationId: medication_id,
        patientId,
        scheduledAt: new Date(scheduled_at),
        status,
        loggedById: req.user.id,
      }
    });
    await audit(req, { action: `dose.${status}`, entity: 'dose_log', entityId: log.id, summary: `تسجيل جرعة: ${med.name} (${status})`, meta: { medication_id, scheduled_at, status } });
    res.status(201).json({ dose_log: log });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to log dose' } });
  }
});

router.get('/today', authRequired, async (req, res) => {
  try {
    const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
    if (!(await assertPatientAccess(req, res, patientId))) return;

    const meds = await prisma.medication.findMany({ where: { patientId, active: true } });
    // Build today's schedule
    const now = new Date();
    const start = new Date(now); start.setHours(0,0,0,0);
    const end = new Date(now); end.setHours(23,59,59,999);

    const logs = await prisma.doseLog.findMany({
      where: { patientId, scheduledAt: { gte: start, lte: end } },
      orderBy: { loggedAt: 'desc' }
    });

    const items = [];
    for (const med of meds) {
      const times = JSON.parse(med.timesJson || '[]');
      for (const t of times) {
        const [hh, mm] = t.split(':').map(Number);
        const scheduledAt = new Date(start);
        scheduledAt.setHours(hh || 0, mm || 0, 0, 0);
        const log = logs.find(l => l.medicationId === med.id && new Date(l.scheduledAt).getTime() === scheduledAt.getTime());
        items.push({
          medication_id: med.id,
          medication_name: med.name,
          dose_label: med.doseLabel,
          scheduled_at: scheduledAt.toISOString(),
          time: t,
          status: log?.status || 'pending',
          log_id: log?.id || null,
        });
      }
    }
    items.sort((a,b) => a.scheduled_at.localeCompare(b.scheduled_at));
    res.json({ date: start.toISOString().slice(0,10), items });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to get doses' } });
  }
});

export default router;
