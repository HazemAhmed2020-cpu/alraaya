import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, requireRole } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

router.post('/invite', authRequired, requireRole('patient'), async (req, res) => {
  try {
    let code = makeCode();
    // ensure uniqueness
    for (let i = 0; i < 5; i++) {
      const exists = await prisma.link.findUnique({ where: { inviteCode: code } });
      if (!exists) break;
      code = makeCode();
    }
    const link = await prisma.link.create({
      data: {
        patientId: req.user.id,
        inviteCode: code,
        status: 'pending',
      }
    });
    await audit(req, { action: 'link.invite_created', entity: 'link', entityId: link.id, summary: `إنشاء كود دعوة لمرافق`, meta: { invite_code: code } });
    res.status(201).json({ invite_code: code, link_id: link.id, expires_at: null });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create invite' } });
  }
});

router.post('/accept', authRequired, requireRole('caregiver'), async (req, res) => {
  try {
    const { invite_code } = req.body || {};
    if (!invite_code) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'invite_code required' } });
    const link = await prisma.link.findUnique({ where: { inviteCode: invite_code } });
    if (!link || link.status !== 'pending') {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Invalid or used invite code' } });
    }
    const updated = await prisma.link.update({
      where: { id: link.id },
      data: { caregiverId: req.user.id, status: 'active', acceptedAt: new Date() },
      include: { patient: { select: { id: true, name: true, phone: true } } }
    });
    await audit(req, { action: 'link.accepted', entity: 'link', entityId: link.id, summary: `المرافق قبل الدعوة وربط بالمريض`, meta: { patient_id: link.patientId } });
    res.json({ link: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to accept invite' } });
  }
});

router.get('/', authRequired, async (req, res) => {
  const user = req.user;
  const where = user.role === 'patient'
    ? { patientId: user.id }
    : user.role === 'caregiver'
      ? { caregiverId: user.id, status: 'active' }
      : {};
  const links = await prisma.link.findMany({
    where,
    include: {
      patient: { select: { id: true, name: true, phone: true } },
      caregiver: { select: { id: true, name: true, phone: true } },
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json({ links });
});

router.patch('/:id/permissions', authRequired, requireRole('patient'), async (req, res) => {
  try {
    const link = await prisma.link.findUnique({ where: { id: req.params.id } });
    if (!link || link.patientId !== req.user.id) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Link not found' } });
    const { can_view, can_edit_meds, can_ack_alerts } = req.body || {};
    const data = {};
    if (typeof can_view === 'boolean') data.canView = can_view;
    if (typeof can_edit_meds === 'boolean') data.canEditMeds = can_edit_meds;
    if (typeof can_ack_alerts === 'boolean') data.canAckAlerts = can_ack_alerts;
    const updated = await prisma.link.update({ where: { id: link.id }, data });
    await audit(req, { action: 'link.permissions_updated', entity: 'link', entityId: link.id, summary: `تعديل صلاحيات المرافق`, meta: data });
    res.json({ link: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to update permissions' } });
  }
});

router.delete('/:id', authRequired, requireRole('patient'), async (req, res) => {
  try {
    const link = await prisma.link.findUnique({ where: { id: req.params.id } });
    if (!link || link.patientId !== req.user.id) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Link not found' } });
    const updated = await prisma.link.update({ where: { id: link.id }, data: { status: 'revoked' } });
    await audit(req, { action: 'link.revoked', entity: 'link', entityId: link.id, summary: `سحب صلاحية/فك ربط المرافق فورًا`, meta: { caregiver_id: link.caregiverId } });
    res.json({ link: updated });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to revoke link' } });
  }
});

export default router;
