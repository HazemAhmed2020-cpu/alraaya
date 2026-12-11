/**
 * Rules engine for Renal Compass.
 * - Evaluates ONLY approved ruleset.
 * - Fixed priority order.
 * - Missing/unknown critical field => "ناقص" (never "عادي").
 * - Returns the first matching rule (decisive).
 */

const UNKNOWN_VALUES = new Set(['مش معروف', 'unknown', '', null, undefined]);

function isMissing(value) {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string' && value.trim() === '') return true;
  return false;
}

function isUnknown(value) {
  if (isMissing(value)) return true;
  if (typeof value === 'string' && UNKNOWN_VALUES.has(value.trim())) return true;
  return false;
}

function normalize(val) {
  if (typeof val === 'string') return val.trim();
  return val;
}

function evalCondition(cond, fields) {
  const fieldVal = normalize(fields[cond.field]);
  const op = cond.op;
  const target = cond.value;

  if (op === 'eq') return fieldVal === target;
  if (op === 'neq') return fieldVal !== target;
  if (op === 'in') return Array.isArray(target) && target.map(normalize).includes(fieldVal);
  if (op === 'not_in') return Array.isArray(target) && !target.map(normalize).includes(fieldVal);
  if (op === 'exists') return !isMissing(fieldVal);
  if (op === 'missing') return isMissing(fieldVal);
  // numeric comparisons (for future use)
  if (op === 'gt') return Number(fieldVal) > Number(target);
  if (op === 'gte') return Number(fieldVal) >= Number(target);
  if (op === 'lt') return Number(fieldVal) < Number(target);
  if (op === 'lte') return Number(fieldVal) <= Number(target);
  return false;
}

function evalWhen(when, fields) {
  if (!when) return false;
  if (when.type === 'any_missing') {
    const list = when.fields || [];
    return list.some((f) => isUnknown(fields[f]));
  }
  if (when.type === 'all') {
    const conds = when.conditions || [];
    if (conds.length === 0) return false;
    return conds.every((c) => evalCondition(c, fields));
  }
  if (when.type === 'any') {
    const conds = when.conditions || [];
    return conds.some((c) => evalCondition(c, fields));
  }
  return false;
}

export function evaluateRules(fields, ruleset) {
  const rules = [...(ruleset.rules || [])]
    .filter((r) => r.enabled !== false)
    .sort((a, b) => (a.priority ?? 999) - (b.priority ?? 999));

  const normalized = {};
  for (const [k, v] of Object.entries(fields || {})) normalized[k] = normalize(v);

  for (const rule of rules) {
    if (evalWhen(rule.when, normalized)) {
      return {
        matched: true,
        rule_id: rule.id,
        rule_version: rule.version,
        rule_name: rule.name,
        triage: rule.then?.triage || 'ناقص',
        color: rule.then?.color || 'gray',
        next_step: rule.then?.action || '',
        reason: buildReason(rule, normalized),
        notify_caregiver: !!rule.then?.notify_caregiver,
        escalation_minutes: rule.then?.escalation_minutes ?? null,
        engine_version: `rules-v${ruleset.version}`,
        ruleset_version: ruleset.version,
      };
    }
  }

  // Fallback: no rule matched (should not happen if ruleset has a catch-all)
  return {
    matched: false,
    rule_id: null,
    rule_version: null,
    rule_name: 'لا قاعدة مطابقة',
    triage: 'ناقص',
    color: 'gray',
    next_step: 'ماقدرناش نقيّم الحالة بالقواعد الحالية. تواصل مع الفريق الطبي.',
    reason: 'لم تنطبق أي قاعدة معتمدة على البيانات المدخلة.',
    notify_caregiver: false,
    escalation_minutes: null,
    engine_version: `rules-v${ruleset.version}`,
    ruleset_version: ruleset.version,
  };
}

function buildReason(rule, fields) {
  // Human-friendly reason based on rule + key fields
  if (rule.id === 'R-01') {
    const missing = (rule.when?.fields || []).filter((f) => isUnknown(fields[f]));
    const labels = {
      edema: 'تورم',
      shortness_of_breath: 'ضيق النفس',
      fever: 'السخونية',
      pain: 'الألم',
      since_when: 'من إمتى',
      severity: 'الشدة',
    };
    const names = missing.map((f) => labels[f] || f);
    return names.length ? `بيانات ناقصة: ${names.join('، ')}` : 'بيانات ناقصة';
  }
  // Compose from matched conditions
  const parts = [];
  const f = fields;
  if (f.edema === 'نعم') parts.push('تورم في الرجلين/الجسم');
  if (f.shortness_of_breath === 'نعم') parts.push('ضيق نفس');
  if (f.fever === 'نعم') parts.push('سخونية');
  if (f.pain === 'نعم') parts.push('ألم');
  if (f.severity && f.severity !== 'مش معروف') parts.push(`الشدة: ${f.severity}`);
  if (f.since_when && f.since_when !== 'مش معروف') parts.push(`منذ: ${f.since_when}`);
  if (parts.length === 0) return rule.name;
  return parts.join(' + ');
}

export function summarizeFieldsForDisplay(fields) {
  const labels = {
    edema: 'تورم',
    shortness_of_breath: 'ضيق النفس',
    fever: 'سخونية',
    pain: 'ألم',
    since_when: 'من إمتى',
    severity: 'الشدة',
    notes: 'ملاحظات',
  };
  return Object.entries(labels).map(([k, label]) => ({
    key: k,
    label,
    value: fields?.[k] ?? 'مش معروف',
  }));
}
