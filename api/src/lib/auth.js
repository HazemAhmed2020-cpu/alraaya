import jwt from 'jsonwebtoken';
import { prisma } from './prisma.js';

const JWT_SECRET = process.env.JWT_SECRET || 'renal-compass-dev-secret-change-in-prod';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, JWT_SECRET, { expiresIn: '30d' });
}

export async function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing token' } });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'User not found' } });
    req.user = user;
    next();
  } catch (e) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Insufficient role' } });
    }
    next();
  };
}

// Check caregiver can access a patient (or user is the patient or a doctor)
export async function canAccessPatient(user, patientId, { needEdit = false, needAck = false } = {}) {
  if (!user) return false;
  if (user.role === 'doctor') return true;
  if (user.role === 'patient') return user.id === patientId;
  if (user.role === 'caregiver') {
    const link = await prisma.link.findFirst({
      where: { patientId, caregiverId: user.id, status: 'active' }
    });
    if (!link) return false;
    if (needEdit && !link.canEditMeds) return false;
    if (needAck && !link.canAckAlerts) return false;
    return true;
  }
  return false;
}

export async function assertPatientAccess(req, res, patientId, opts = {}) {
  const ok = await canAccessPatient(req.user, patientId, opts);
  if (!ok) {
    res.status(403).json({ error: { code: 'FORBIDDEN', message: 'No access to this patient' } });
    return false;
  }
  return true;
}
