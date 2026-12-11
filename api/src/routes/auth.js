import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';
import { signToken, authRequired } from '../lib/auth.js';
import { audit } from '../lib/audit.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const { name, phone, password, role, language } = req.body || {};
    if (!name || !phone || !password || !role) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'name, phone, password, role are required' } });
    }
    if (!['patient', 'caregiver', 'doctor'].includes(role)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'invalid role' } });
    }
    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) return res.status(409).json({ error: { code: 'CONFLICT', message: 'Phone already registered' } });

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, phone, passwordHash, role, language: language || 'ar' }
    });
    const token = signToken(user);
    await audit({ user }, { action: 'auth.register', entity: 'user', entityId: user.id, summary: `تسجيل حساب جديد (${role})`, meta: { role } });
    res.status(201).json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role, language: user.language } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Registration failed' } });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { phone, password } = req.body || {};
    if (!phone || !password) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'phone and password required' } });
    const user = await prisma.user.findUnique({ where: { phone } });
    if (!user) return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong phone or password' } });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Wrong phone or password' } });
    const token = signToken(user);
    res.json({ token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role, language: user.language } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Login failed' } });
  }
});

router.get('/me', authRequired, async (req, res) => {
  const user = req.user;
  let links = [];
  if (user.role === 'patient') {
    links = await prisma.link.findMany({
      where: { patientId: user.id, status: 'active' },
      include: { caregiver: { select: { id: true, name: true, phone: true } } }
    });
  } else if (user.role === 'caregiver') {
    links = await prisma.link.findMany({
      where: { caregiverId: user.id, status: 'active' },
      include: { patient: { select: { id: true, name: true, phone: true } } }
    });
  }
  res.json({ user: { id: user.id, name: user.name, phone: user.phone, role: user.role, language: user.language }, links });
});

export default router;
