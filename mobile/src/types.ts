export type Role = 'patient' | 'caregiver' | 'doctor';

export interface User {
  id: string;
  name: string;
  phone: string;
  role: Role;
  language: 'ar' | 'en';
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Medication {
  id: string;
  patientId: string;
  name: string;
  doseLabel: string;
  times: string[];
  notes: string;
  active: boolean;
}

export interface DoseTodayItem {
  medication_id: string;
  medication_name: string;
  dose_label: string;
  scheduled_at: string;
  time: string;
  status: 'pending' | 'taken' | 'missed' | 'snoozed';
  log_id: string | null;
}

export interface CheckinFields {
  edema: string;
  shortness_of_breath: string;
  fever: string;
  pain: string;
  since_when: string;
  severity: string;
  notes?: string;
}

export interface CheckinEvaluateResponse {
  checkin_id: string;
  triage: string;
  color: string;
  next_step: string;
  reason: string;
  matched_rule: { id: string; version: number; name: string };
  engine_version: string;
  alert_created: boolean;
  alert_id: string | null;
}

export interface AlertItem {
  id: string;
  patientId: string;
  triage: string;
  message: string;
  status: 'open' | 'acknowledged' | 'escalated' | 'closed';
  createdAt: string;
  ackAction?: string | null;
  patient?: { id: string; name: string; phone: string };
  assignedCaregiver?: { id: string; name: string; phone: string } | null;
  checkin?: { id: string; rawText: string; fields: CheckinFields; triage: string; reason: string; matchedRuleId: string; matchedRuleVersion: number } | null;
}

export interface FoodItem {
  id: string;
  name_ar: string;
  name_en: string;
  category: string;
  sodium_mg: number | null;
  potassium_mg: number | null;
  phosphorus_mg: number | null;
  protein_g: number | null;
}

export interface MealCalcItem {
  food_id: string;
  name_ar: string;
  grams: number;
  sodium_mg: number | null;
  potassium_mg: number | null;
  phosphorus_mg: number | null;
  protein_g: number | null;
  source: string;
}

export interface MealCalcResult {
  items: MealCalcItem[];
  totals: { sodium_mg: number; potassium_mg: number; phosphorus_mg: number; protein_g: number };
  missing: any[];
  unknown_items: any[];
  source: string;
}

export interface Lab {
  id: string;
  testName: string;
  value: number;
  unit: string;
  takenAt: string;
  source: 'manual' | 'ocr';
  confirmed: boolean;
}

export interface DialysisSession {
  id: string;
  scheduledAt: string;
  location: string;
  notes: string;
  status: string;
}
