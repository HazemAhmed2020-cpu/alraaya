import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

async function getCaregiversInOrder(patientId) {
  const links = await prisma.link.findMany({
    where: { patientId, status: 'active', canAckAlerts: true },
    include: { caregiver: { select: { id: true, name: true, phone: true } } },
    orderBy: { createdAt: 'asc' }
  });
  return links.map(l => l.caregiver).filter(Boolean);
}

export async function escalateOverdueAlerts() {
  const now = new Date();
  const openAlerts = await prisma.alert.findMany({
    where: { status: 'open', escalationMinutes: { not: null } },
    include: { patient: { select: { id: true, name: true } } }
  });
  const escalated = [];
  for (const alert of openAlerts) {
    const deadline = new Date(alert.createdAt.getTime() + (alert.escalationMinutes || 0) * 60 * 1000);
    if (now < deadline) continue;
    const caregivers = await getCaregiversInOrder(alert.patientId);
    if (caregivers.length === 0) continue;
    const currentIdx = caregivers.findIndex(c => c.id === alert.assignedCaregiverId);
    const nextIdx = currentIdx + 1;
    if (nextIdx >= caregivers.length) {
      // No next caregiver; mark escalated but keep open
      if (alert.status !== 'escalated') {
        await prisma.alert.update({ where: { id: alert.id }, data: { status: 'escalated' } });
        await audit({ user: { id: null, role: 'system', name: 'system' } }, {
          action: 'alert.escalated_no_next',
          entity: 'alert',
          entityId: alert.id,
          summary: `تصعيد تنبيه: لا يوجد مرافق تالي للمريض ${alert.patient?.name || ''}`,
          meta: { patient_id: alert.patientId }
        });
        escalated.push(alert.id);
      }
      continue;
    }
    const next = caregivers[nextIdx];
    await prisma.alert.update({
      where: { id: alert.id },
      data: { assignedCaregiverId: next.id, status: 'escalated' }
    });
    // Create a fresh open alert for the next caregiver? Or keep same alert reassigned.
    // Better: keep same alert but re-open as escalated->open for next caregiver with new timestamp window.
    // Simpler for demo: create a new alert record for next caregiver, mark old as escalated.
    await prisma.alert.create({
      data: {
        patientId: alert.patientId,
        checkinId: alert.checkinId,
        triage: alert.triage,
        message: alert.message + ` (تصعيد تلقائي: لم يتم الرد من المرافق السابق)`,
        status: 'open',
        assignedCaregiverId: next.id,
        escalationMinutes: alert.escalationMinutes,
      }
    });
    await audit({ user: { id: null, role: 'system', name: 'system' } }, {
      action: 'alert.escalated',
      entity: 'alert',
      entityId: alert.id,
      summary: `تصعيد التنبيه للمرافق التالي (${next.name})`,
      meta: { patient_id: alert.patientId, from: alert.assignedCaregiverId, to: next.id }
    });
    escalated.push(alert.id);
  }
  return escalated;
}

router.get('/', authRequired, async (req, res) => {
  try {
    // Run escalation check on read (lightweight for demo)
    await escalateOverdueAlerts().catch(() => {});

    const patientId = req.query.patient_id;
    const status = req.query.status;
    const where = {};
    if (patientId) {
      if (!(await assertPatientAccess(req, res, patientId))) return;
      where.patientId = patientId;
    } else if (req.user.role === 'caregiver') {
      // show alerts assigned to this caregiver or for linked patients
      const links = await prisma.link.findMany({ where: { caregiverId: req.user.id, status: 'active' }, select: { patientId: true } });
      where.patientId = { in: links.map(l => l.patientId) };
    } else if (req.user.role === 'patient') {
      where.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      // doctor can see all; optionally filter
    }
    if (status) where.status = status;

    const alerts = await prisma.alert.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(Number(req.query.limit) || 100, 500),
      include: {
        patient: { select: { id: true, name: true, phone: true } },
        assignedCaregiver: { select: { id: true, name: true, phone: true } },
        checkin: { select: { id: true, rawText: true, fieldsJson: true, triage: true, reason: true, matchedRuleId: true, matchedRuleVersion: true } }
      }
    });
    res.json({ alerts: alerts.map(a => ({
      ...a,
      checkin: a.checkin ? { ...a.checkin, fields: JSON.parse(a.checkin.fieldsJson) } : null
    })) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to list alerts' } });
  }
});

router.post('/:id/ack', authRequired, async (req, res) => {
  try {
    const alert = await prisma.alert.findUnique({ where: { id: req.params.id } });
    if (!alert) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Alert not found' } });

    // Must be assigned caregiver (or any active caregiver for that patient with ack permission) or doctor
    if (req.user.role === 'caregiver') {
      const ok = await assertPatientAccess(req, res, alert.patientId, { needAck: true });
      if (!ok) return;
    } else if (req.user.role === 'patient') {
      // patient shouldn't ack caregiver alert, but allow for demo flexibility
      if (req.user.id !== alert.patientId) return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Forbidden' } });
    }

    const { action, note } = req.body || {};
    const ackAction = ['seen', 'called', 'dismissed'].includes(action) ? action : 'seen';
    const updated = await prisma.alert.update({
      where: { id: alert.id },
      data: {
        status: 'acknowledged',
        ackById: req.user.id,
        ackAt: new Date(),
        ackAction,
      },
      include: { patient: { select: { id: true, name: true } } }
    });

    await audit(req, {
      action: `alert.${ackAction}`,
      entity: 'alert',
      entityId: alert.id,
      summary: `المرافق ${req.user.name} ${ackAction === 'seen' ? 'شاهد التنبيه' : ackAction === 'called' ? 'اتصل بالمريض' : 'أغلق التنبيه'}`,
      meta: { patient_id: alert.patientId, note: note || '' }
    });

    // Also mark any other open escalated copies for same checkin as closed
    if (alert.checkinId) {
      await prisma.alert.updateMany({
        where: { checkinId: alert.checkinId, id: { not: alert.id }, status: { in: ['open', 'escalated'] } },
        data: { status: 'closed' }
      });
    }

    res.json({ alert: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to ack alert' } });
  }
});

export default router;
