import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { evaluateRules } from '../services/rulesEngine.js';

const router = Router();

async function getActiveRuleset() {
  const rs = await prisma.ruleset.findFirst({
    where: { status: 'approved' },
    orderBy: { version: 'desc' }
  });
  return rs;
}

async function getCaregiversInOrder(patientId) {
  const links = await prisma.link.findMany({
    where: { patientId, status: 'active', canAckAlerts: true },
    include: { caregiver: { select: { id: true, name: true, phone: true } } },
    orderBy: { createdAt: 'asc' }
  });
  return links.map(l => l.caregiver).filter(Boolean);
}

router.post('/evaluate', authRequired, async (req, res) => {
  try {
    const { patient_id, source, raw_text, fields, confirmed } = req.body || {};
    const patientId = patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
    if (!(await assertPatientAccess(req, res, patientId))) return;
    if (!fields || typeof fields !== 'object') {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'fields object required' } });
    }
    if (!confirmed) {
      return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Patient must confirm extracted fields before evaluation' } });
    }

    const ruleset = await getActiveRuleset();
    if (!ruleset) {
      return res.status(409).json({ error: { code: 'NO_APPROVED_RULESET', message: 'No approved ruleset available' } });
    }
    const rules = JSON.parse(ruleset.rulesJson);
    const result = evaluateRules(fields, { version: ruleset.version, rules });

    const checkin = await prisma.checkin.create({
      data: {
        patientId,
        source: source || 'manual',
        rawText: raw_text || '',
        fieldsJson: JSON.stringify(fields),
        confirmed: true,
        triage: result.triage,
        color: result.color,
        nextStep: result.next_step,
        reason: result.reason,
        matchedRuleId: result.rule_id,
        matchedRuleVersion: result.rule_version,
        engineVersion: result.engine_version,
      }
    });

    await audit(req, {
      action: 'checkin.evaluated',
      entity: 'checkin',
      entityId: checkin.id,
      summary: `تقييم Check-in: ${result.triage} (${result.rule_id || 'no-rule'} v${result.rule_version || '-'})`,
      meta: {
        patient_id: patientId,
        rule_id: result.rule_id,
        rule_version: result.rule_version,
        ruleset_version: ruleset.version,
        triage: result.triage,
      }
    });

    let alert = null;
    if (result.notify_caregiver) {
      const caregivers = await getCaregiversInOrder(patientId);
      const first = caregivers[0] || null;
      const patient = await prisma.user.findUnique({ where: { id: patientId }, select: { name: true } });
      const msg = `تنبيه (${result.triage}) للمريض ${patient?.name || ''}: ${result.reason}. الإجراء: ${result.next_step}`;
      alert = await prisma.alert.create({
        data: {
          patientId,
          checkinId: checkin.id,
          triage: result.triage,
          message: msg,
          status: 'open',
          assignedCaregiverId: first?.id || null,
          escalationMinutes: result.escalation_minutes,
        }
      });
      await audit(req, {
        action: 'alert.created',
        entity: 'alert',
        entityId: alert.id,
        summary: `إنشاء تنبيه ${result.triage} للمرافقين`,
        meta: { patient_id: patientId, checkin_id: checkin.id, assigned_to: first?.id || null, caregivers_count: caregivers.length }
      });
    }

    res.status(201).json({
      checkin_id: checkin.id,
      triage: result.triage,
      color: result.color,
      next_step: result.next_step,
      reason: result.reason,
      matched_rule: { id: result.rule_id, version: result.rule_version, name: result.rule_name },
      engine_version: result.engine_version,
      ruleset_version: ruleset.version,
      alert_created: !!alert,
      alert_id: alert?.id || null,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Evaluation failed' } });
  }
});

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const checkins = await prisma.checkin.findMany({
    where: { patientId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(Number(req.query.limit) || 50, 200),
  });
  res.json({ checkins: checkins.map(c => ({ ...c, fields: JSON.parse(c.fieldsJson) })) });
});

export default router;
