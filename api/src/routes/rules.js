import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, requireRole } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.get('/', authRequired, async (req, res) => {
  const rulesets = await prisma.ruleset.findMany({
    orderBy: { version: 'desc' },
    include: {
      createdBy: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
    }
  });
  res.json({ rulesets: rulesets.map(r => ({ ...r, rules: JSON.parse(r.rulesJson) })) });
});

router.get('/active', authRequired, async (req, res) => {
  const rs = await prisma.ruleset.findFirst({ where: { status: 'approved' }, orderBy: { version: 'desc' } });
  if (!rs) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'No active approved ruleset' } });
  res.json({ ruleset: { ...rs, rules: JSON.parse(rs.rulesJson) } });
});

router.post('/', authRequired, requireRole('doctor'), async (req, res) => {
  try {
    const { base_version, notes, rules } = req.body || {};
    if (!Array.isArray(rules) || rules.length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'rules array required' } });
    }
    // Determine next version
    const latest = await prisma.ruleset.findFirst({ orderBy: { version: 'desc' } });
    const nextVersion = (latest?.version || 0) + 1;

    // Basic validation: each rule must have id and then.triage
    for (const r of rules) {
      if (!r.id || !r.then || !r.then.triage) {
        return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: `Rule ${r.id || '?'} missing id or then.triage` } });
      }
    }

    const rs = await prisma.ruleset.create({
      data: {
        version: nextVersion,
        status: 'draft',
        rulesJson: JSON.stringify(rules),
        notes: notes || `مسودة مبنية على v${base_version || latest?.version || 0}`,
        createdById: req.user.id,
      }
    });
    await audit(req, { action: 'rules.draft_created', entity: 'ruleset', entityId: String(rs.version), summary: `إنشاء مسودة قواعد v${nextVersion}`, meta: { version: nextVersion, base_version } });
    res.status(201).json({ ruleset: { ...rs, rules } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to create ruleset draft' } });
  }
});

router.post('/:version/approve', authRequired, requireRole('doctor'), async (req, res) => {
  try {
    const version = Number(req.params.version);
    const rs = await prisma.ruleset.findUnique({ where: { version } });
    if (!rs) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ruleset not found' } });
    if (rs.status === 'approved') return res.status(400).json({ error: { code: 'ALREADY_APPROVED', message: 'Ruleset already approved' } });

    // Approve this one. (We keep others as historical approved records? Or demote?)
    // For auditability, keep history: previous approved remain approved in history but only latest approved is "active".
    // Our getActiveRuleset() picks latest approved, so that's fine.
    const updated = await prisma.ruleset.update({
      where: { version },
      data: { status: 'approved', approvedById: req.user.id, approvedAt: new Date() }
    });
    await audit(req, { action: 'rules.approved', entity: 'ruleset', entityId: String(version), summary: `اعتماد قواعد النسخة v${version}`, meta: { version } });
    res.json({ ruleset: { ...updated, rules: JSON.parse(updated.rulesJson) } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to approve ruleset' } });
  }
});

export default router;
