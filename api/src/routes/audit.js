import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, requireRole } from '../lib/auth.js';

const router = Router();

router.get('/', authRequired, requireRole('doctor'), async (req, res) => {
  const where = {};
  if (req.query.patient_id) {
    // filter by meta containing patient_id OR entity_id match - simple approach: search in summary/metaJson
    // For SQLite we can't do JSON path easily; fetch and filter lightly
  }
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: { at: 'desc' },
    take: limit,
  });
  let items = logs.map(l => ({ ...l, meta: JSON.parse(l.metaJson || '{}') }));
  if (req.query.patient_id) {
    const pid = req.query.patient_id;
    items = items.filter(l => l.meta?.patient_id === pid || l.entityId === pid);
  }
  res.json({ logs: items });
});

export default router;
