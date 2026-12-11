import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, requireRole } from '../lib/auth.js';

const router = Router();

// Doctor can list patients (for dashboard)
router.get('/', authRequired, requireRole('doctor'), async (req, res) => {
  const role = req.query.role;
  const where = {};
  if (role) where.role = role;
  const users = await prisma.user.findMany({
    where,
    select: { id: true, name: true, phone: true, role: true, language: true, createdAt: true },
    orderBy: { createdAt: 'desc' }
  });
  res.json({ users });
});

export default router;
