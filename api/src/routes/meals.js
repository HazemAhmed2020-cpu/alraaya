import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authRequired, assertPatientAccess } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { calculateMeal } from '../services/foodCalc.js';
import { FOOD_TABLE, FOOD_TABLE_VERSION, searchFoods } from '../services/foodTable.js';

const router = Router();

router.get('/food-table', authRequired, async (req, res) => {
  const q = req.query.q;
  const items = q ? searchFoods(q) : FOOD_TABLE;
  res.json({ version: FOOD_TABLE_VERSION, count: items.length, items });
});

router.post('/calculate', authRequired, async (req, res) => {
  try {
    const { items } = req.body || {};
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'items array required' } });
    }
    const result = calculateMeal(items);
    res.json(result);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Calculation failed' } });
  }
});

router.get('/', authRequired, async (req, res) => {
  const patientId = req.query.patient_id || (req.user.role === 'patient' ? req.user.id : null);
  if (!patientId) return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id required' } });
  if (!(await assertPatientAccess(req, res, patientId))) return;
  const where = { patientId };
  if (req.query.date) {
    const d = new Date(req.query.date);
    const start = new Date(d); start.setHours(0,0,0,0);
    const end = new Date(d); end.setHours(23,59,59,999);
    where.createdAt = { gte: start, lte: end };
  }
  const meals = await prisma.meal.findMany({ where, orderBy: { createdAt: 'desc' } });
  res.json({ meals: meals.map(m => ({ ...m, items: JSON.parse(m.itemsJson), totals: JSON.parse(m.totalsJson), source_refs: JSON.parse(m.sourceRefs) })) });
});

router.post('/', authRequired, async (req, res) => {
  try {
    const { patient_id, items, confirmed, photo_url } = req.body || {};
    const patientId = patient_id || (req.user.role === 'patient' ? req.user.id : null);
    if (!patientId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'patient_id and items required' } });
    }
    if (!(await assertPatientAccess(req, res, patientId, { needEdit: req.user.role === 'caregiver' }))) return;
    if (!confirmed) {
      return res.status(400).json({ error: { code: 'CONFIRMATION_REQUIRED', message: 'Meal must be confirmed before saving' } });
    }
    const calc = calculateMeal(items);
    if (calc.unknown_items.length > 0) {
      // Allow save but caller should have shown unknowns; we still save known ones with note
    }
    const meal = await prisma.meal.create({
      data: {
        patientId,
        itemsJson: JSON.stringify(calc.items),
        totalsJson: JSON.stringify(calc.totals),
        sourceRefs: JSON.stringify([calc.source]),
        photoUrl: photo_url || null,
        confirmed: true,
      }
    });
    await audit(req, { action: 'meal.created', entity: 'meal', entityId: meal.id, summary: `حفظ وجبة (${calc.items.length} صنف)`, meta: { patient_id: patientId, totals: calc.totals } });
    res.status(201).json({ meal: { ...meal, items: calc.items, totals: calc.totals, source_refs: [calc.source] }, calculation: calc });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Failed to save meal' } });
  }
});

export default router;
