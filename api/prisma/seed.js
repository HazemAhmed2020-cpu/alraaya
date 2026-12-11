import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const prisma = new PrismaClient();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  console.log('Seeding Renal Compass demo data...');

  // Clean
  await prisma.auditLog.deleteMany();
  await prisma.alert.deleteMany();
  await prisma.checkin.deleteMany();
  await prisma.meal.deleteMany();
  await prisma.lab.deleteMany();
  await prisma.doseLog.deleteMany();
  await prisma.dialysisSession.deleteMany();
  await prisma.medication.deleteMany();
  await prisma.target.deleteMany();
  await prisma.link.deleteMany();
  await prisma.ruleset.deleteMany();
  await prisma.user.deleteMany();

  const pw = await bcrypt.hash('demo1234', 10);

  const doctor = await prisma.user.create({
    data: { name: 'د. أحمد حسن', phone: '01000000099', passwordHash: pw, role: 'doctor', language: 'ar' }
  });
  const patient = await prisma.user.create({
    data: { name: 'عم محمد', phone: '01000000001', passwordHash: pw, role: 'patient', language: 'ar' }
  });
  const caregiver = await prisma.user.create({
    data: { name: 'منى (بنته)', phone: '01000000002', passwordHash: pw, role: 'caregiver', language: 'ar' }
  });
  const caregiver2 = await prisma.user.create({
    data: { name: 'أحمد (ابنه)', phone: '01000000003', passwordHash: pw, role: 'caregiver', language: 'ar' }
  });

  // Link caregiver -> patient
  await prisma.link.create({
    data: {
      patientId: patient.id,
      caregiverId: caregiver.id,
      inviteCode: 'DEMO01',
      status: 'active',
      canView: true,
      canEditMeds: false,
      canAckAlerts: true,
      acceptedAt: new Date(),
    }
  });
  await prisma.link.create({
    data: {
      patientId: patient.id,
      caregiverId: caregiver2.id,
      inviteCode: 'DEMO02',
      status: 'active',
      canView: true,
      canEditMeds: false,
      canAckAlerts: true,
      acceptedAt: new Date(),
    }
  });

  // Ruleset v2 (approved) from docs/rules.json
  const rulesPath = path.resolve(__dirname, '../../docs/rules.json');
  const rulesFile = JSON.parse(fs.readFileSync(rulesPath, 'utf-8'));
  await prisma.ruleset.create({
    data: {
      version: rulesFile.version || 2,
      status: 'approved',
      rulesJson: JSON.stringify(rulesFile.rules),
      notes: rulesFile.notes || 'Demo rules v2',
      createdById: doctor.id,
      approvedById: doctor.id,
      approvedAt: new Date('2026-12-10T10:00:00Z'),
    }
  });

  // Targets for patient
  await prisma.target.create({
    data: {
      patientId: patient.id,
      updatedById: doctor.id,
      targetsJson: JSON.stringify([
        { key: 'potassium_mg_per_day', label: 'أقصى بوتاسيوم/يوم', value: 2000, unit: 'mg' },
        { key: 'sodium_mg_per_day', label: 'أقصى صوديوم/يوم', value: 2000, unit: 'mg' },
        { key: 'phosphorus_mg_per_day', label: 'أقصى فوسفور/يوم', value: 800, unit: 'mg' },
        { key: 'protein_g_per_day', label: 'بروتين/يوم (هدف)', value: 60, unit: 'g' },
        { key: 'fluid_ml_per_day', label: 'أقصى سوائل/يوم', value: 1000, unit: 'ml' }
      ])
    }
  });

  // Medications
  const med1 = await prisma.medication.create({
    data: { patientId: patient.id, name: 'فوروسيميد', doseLabel: 'حبة واحدة', timesJson: JSON.stringify(['08:00', '20:00']), notes: 'بعد الأكل', active: true }
  });
  await prisma.medication.create({
    data: { patientId: patient.id, name: 'كالسيوم كربونات', doseLabel: 'حبة واحدة', timesJson: JSON.stringify(['09:00', '15:00', '21:00']), notes: 'مع الوجبة', active: true }
  });
  await prisma.medication.create({
    data: { patientId: patient.id, name: 'أملوديبين', doseLabel: 'حبة واحدة', timesJson: JSON.stringify(['08:00']), notes: 'للضغط - حسب تعليمات الدكتور', active: true }
  });

  // Dialysis sessions (upcoming + past)
  const today = new Date('2026-12-11T09:00:00Z');
  await prisma.dialysisSession.createMany({
    data: [
      { patientId: patient.id, scheduledAt: new Date('2026-12-09T09:00:00Z'), location: 'مستشفى العريش العام', notes: '', status: 'done' },
      { patientId: patient.id, scheduledAt: new Date('2026-12-11T09:00:00Z'), location: 'مستشفى العريش العام', notes: 'الجمعة', status: 'scheduled' },
      { patientId: patient.id, scheduledAt: new Date('2026-12-13T09:00:00Z'), location: 'مستشفى العريش العام', notes: 'الأحد', status: 'scheduled' },
      { patientId: patient.id, scheduledAt: new Date('2026-12-16T09:00:00Z'), location: 'مستشفى العريش العام', notes: 'الأربعاء', status: 'scheduled' },
    ]
  });

  // Labs: Potassium over 3 months (for demo chart)
  const potassiumSeries = [
    { date: '2026-09-15', value: 4.8 },
    { date: '2026-09-29', value: 5.1 },
    { date: '2026-10-13', value: 5.4 },
    { date: '2026-10-27', value: 5.0 },
    { date: '2026-11-10', value: 5.6 },
    { date: '2026-11-24', value: 5.2 },
    { date: '2026-12-08', value: 5.8 },
  ];
  for (const p of potassiumSeries) {
    await prisma.lab.create({
      data: { patientId: patient.id, testName: 'Potassium', value: p.value, unit: 'mmol/L', takenAt: new Date(p.date), source: 'manual', confirmed: true }
    });
  }
  // A few other labs
  await prisma.lab.create({ data: { patientId: patient.id, testName: 'Creatinine', value: 7.2, unit: 'mg/dL', takenAt: new Date('2026-12-08'), source: 'manual', confirmed: true } });
  await prisma.lab.create({ data: { patientId: patient.id, testName: 'Sodium', value: 136, unit: 'mmol/L', takenAt: new Date('2026-12-08'), source: 'manual', confirmed: true } });
  await prisma.lab.create({ data: { patientId: patient.id, testName: 'Hemoglobin', value: 10.2, unit: 'g/dL', takenAt: new Date('2026-12-08'), source: 'manual', confirmed: true } });

  // A sample meal
  await prisma.meal.create({
    data: {
      patientId: patient.id,
      itemsJson: JSON.stringify([
        { food_id: 'white_rice_cooked', name_ar: 'أرز أبيض مطبوخ', name_en: 'Cooked white rice', grams: 200, sodium_mg: 2, potassium_mg: 70, phosphorus_mg: 86, protein_g: 5.4, source: 'food_table_v1' },
        { food_id: 'grilled_chicken', name_ar: 'فراخ مشوية', name_en: 'Grilled chicken', grams: 150, sodium_mg: 112.5, potassium_mg: 384, phosphorus_mg: 330, protein_g: 40.5, source: 'food_table_v1' }
      ]),
      totalsJson: JSON.stringify({ sodium_mg: 114.5, potassium_mg: 454, phosphorus_mg: 416, protein_g: 45.9 }),
      sourceRefs: JSON.stringify(['food_table_v1']),
      confirmed: true,
      createdAt: new Date('2026-12-11T12:30:00Z'),
    }
  });

  // Audit seed entries
  await prisma.auditLog.createMany({
    data: [
      { actorId: doctor.id, actorRole: 'doctor', actorName: doctor.name, action: 'rules.approved', entity: 'ruleset', entityId: '2', summary: 'اعتماد قواعد النسخة v2', metaJson: JSON.stringify({ version: 2 }) },
      { actorId: doctor.id, actorRole: 'doctor', actorName: doctor.name, action: 'targets.updated', entity: 'target', entityId: patient.id, summary: 'تحديث أهداف المريض عم محمد', metaJson: JSON.stringify({ patient_id: patient.id }) },
      { actorId: patient.id, actorRole: 'patient', actorName: patient.name, action: 'link.accepted', entity: 'link', entityId: 'seed', summary: 'ربط المرافق منى (بنته)', metaJson: JSON.stringify({ patient_id: patient.id }) },
    ]
  });

  console.log('Seed complete.');
  console.log({ doctor: doctor.phone, patient: patient.phone, caregiver: caregiver.phone, password: 'demo1234' });
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
