# Renal Compass — API Contract & DB Schema (v0.1)

> مصدر الحقيقة المتفق عليه بين Mobile / Backend / AI. أي تغيير هنا يتسجل ويتبلغ للفريق.
> Base URL (local): `http://localhost:4000/api`
> Auth: `Authorization: Bearer <jwt>` (ما عدا register/login)

## الأدوار
- `patient` مريض
- `caregiver` مرافق
- `doctor` دكتور (لوحة الويب)

## مبادئ أمان / قواعد ذهبية
- لا تشخيص، لا جرعات، لا حدود أكل من التطبيق بدون `targets` معتمدة من الدكتور.
- محرك القواعد يقيّم فقط قواعد `approved`. قاعدة مش approved لا تُستخدم.
- أي إجابة ناقصة => نتيجة `ناقص` (مش `عادي`).
- لا حفظ لنتيجة OCR/صوت قبل تأكيد المستخدم.
- ملف الصوت وصورة التحليل لا يُخزّنان (تُعالج ثم تُحذف).
- كل تعديل مهم يُسجّل في `audit_log`.

---

## 1) Auth & Users

### POST /api/auth/register
Body:
```json
{ "name": "عم محمد", "phone": "01000000001", "password": "123456", "role": "patient", "language": "ar" }
```
Response `201`:
```json
{ "token": "<jwt>", "user": { "id": "u1", "name": "عم محمد", "role": "patient", "language": "ar" } }
```

### POST /api/auth/login
Body: `{ "phone": "01000000001", "password": "123456" }`
Response: same as register.

### GET /api/auth/me
Returns current user + linked patients/caregivers summary.

---

## 2) Links (ربط المرافق)
### POST /api/links/invite  (patient only)
Creates an invite code for a caregiver.
Response:
```json
{ "invite_code": "A7K2Q9", "expires_at": "2026-12-12T10:00:00Z" }
```

### POST /api/links/accept  (caregiver only)
Body: `{ "invite_code": "A7K2Q9" }`
Response:
```json
{ "link": { "id": "l1", "patient_id": "u1", "caregiver_id": "u2", "permissions": { "can_view": true, "can_edit_meds": false, "can_ack_alerts": true }, "status": "active" } }
```

### GET /api/links  (patient/caregiver)
List links for current user.

### PATCH /api/links/:id/permissions  (patient only)
Body: `{ "can_view": true, "can_edit_meds": false, "can_ack_alerts": true }`
Also writes `audit_log`.

### DELETE /api/links/:id  (patient only)  (سحب الصلاحية/فك الربط)
Revokes link immediately. Caregiver loses access at once.

---

## 3) Medications & Doses
### GET /api/medications?patient_id=
### POST /api/medications
Body:
```json
{ "patient_id":"u1", "name":"فوروسيميد", "dose_label":"حبة واحدة", "times":["08:00","20:00"], "notes":"بعد الأكل", "active":true }
```
`dose_label` نص وصفي فقط (ليس جرعة طبية محسوبة من التطبيق).

### PATCH /api/medications/:id
### DELETE /api/medications/:id

### POST /api/doses/log
Body:
```json
{ "medication_id":"m1", "scheduled_at":"2026-12-11T08:00:00Z", "status":"taken", "patient_id":"u1" }
```
`status`: `taken | missed | snoozed`
> ملاحظة: "تذكير" لا يغيّر الجرعة أبداً. snooze يسجّل كتأجيل للتذكير فقط.

### GET /api/doses/today?patient_id=
Returns today's dose instances (derived from schedule + logs).

---

## 4) Dialysis Sessions
### GET /api/dialysis-sessions?patient_id=
### POST /api/dialysis-sessions
Body:
```json
{ "patient_id":"u1", "scheduled_at":"2026-12-12T09:00:00Z", "location":"مستشفى العريش العام", "notes":"صيام قبلها حسب التعليمات", "status":"scheduled" }
```
`status`: `scheduled | done | missed | cancelled`

### PATCH /api/dialysis-sessions/:id

---

## 5) Labs
### GET /api/labs?patient_id=&from=&to=
### POST /api/labs
Body (بعد تأكيد المستخدم):
```json
{
  "patient_id":"u1",
  "test_name":"Potassium",
  "value":5.8,
  "unit":"mmol/L",
  "taken_at":"2026-12-11",
  "source":"manual",
  "confirmed": true
}
```
`source`: `manual | ocr`
> لا يُقبل حفظ OCR بدون `confirmed:true`.

### GET /api/labs/series?patient_id=&test_name=Potassium
Returns time series for charts.

---

## 6) Meals / Food
### GET /api/meals?patient_id=&date=
### POST /api/meals
Body (بعد تأكيد الأصناف والوزن):
```json
{
  "patient_id":"u1",
  "items":[
    {"food_id":"foul_medames","name_ar":"فول مدمس","grams":200},
    {"food_id":"baladi_bread","name_ar":"عيش بلدي","grams":90}
  ],
  "totals": { "sodium_mg": 520, "potassium_mg": 760, "phosphorus_mg": 280, "protein_g": 18.4 },
  "source_refs": ["food_table_v1"],
  "photo_url": null,
  "confirmed": true
}
```
> photo_url اختياري/محلي؛ لا نرفع صور الأكل للسيرفر في الـ MVP إلا لو احتجناها. الحساب يتم من جدول الأكل.

### GET /api/food-table
Returns the Egyptian food table used for calculations.

---

## 7) Check-ins (الأعراض) + Rules Engine
### Check-in field shape (متفق عليه)
```json
{
  "edema": "نعم|لا|مش معروف",
  "shortness_of_breath": "نعم|لا|مش معروف",
  "fever": "نعم|لا|مش معروف",
  "pain": "نعم|لا|مش معروف",
  "since_when": "من امبارح|اليوم|منذ 3 أيام|مش معروف|...",
  "severity": "خفيف|متوسط|شديد|مش معروف",
  "notes": "نص حر اختياري"
}
```
أي حقل غير موجود/فارغ يعتبر **ناقص**.

### POST /api/checkins/evaluate
Body:
```json
{
  "patient_id":"u1",
  "source":"voice|manual",
  "raw_text":"رجلي وارمة ونفسي مقطوع من امبارح",
  "fields": {
    "edema":"نعم",
    "shortness_of_breath":"نعم",
    "fever":"لا",
    "pain":"لا",
    "since_when":"من امبارح",
    "severity":"متوسط",
    "notes":""
  },
  "confirmed": true
}
```
Rules:
- يقيم فقط قواعد `approved`.
- الترتيب ثابت حسب `priority`.
- أول قاعدة تنطبق = النتيجة الحاسمة (مع تسجيل).
- ناقص => `triage=ناقص` ولا يتحول لعادي.

Response:
```json
{
  "checkin_id":"c1",
  "triage":"عاجل",
  "color":"red",
  "next_step":"تواصل عاجل مع الدكتور أو الجهة الطبية الآن...",
  "reason":"تورم في الرجلين + ضيق نفس",
  "matched_rule": { "id":"R-07", "version":2, "name":"تورم + ضيق نفس" },
  "engine_version":"rules-v2",
  "alert_created": true,
  "alert_id":"a1"
}
```

### GET /api/checkins?patient_id=

---

## 8) Alerts (تنبيهات المرافق)
### GET /api/alerts?patient_id=&status=
`status`: `open | acknowledged | escalated | closed`

### POST /api/alerts/:id/ack
Body: `{ "action": "seen" | "called" | "dismissed", "note": "اتصلت بيه" }`
- يسجل `ack_by`, `ack_at`.
- يكتب audit log.

Escalation logic (server-side): لو alert عاجل ولم يتم ack خلال `escalation_minutes`، يتم تصعيده للمرافق التالي في ترتيب الربط.

---

## 9) Rules (Doctor)
### GET /api/rules
Returns current ruleset (including draft/approved history).

### POST /api/rules  (doctor)
Create new draft version (clone + edits).
Body:
```json
{ "base_version": 2, "notes":"تعديل R-07", "rules":[ ... ] }
```

### POST /api/rules/:version/approve  (doctor)
Marks version as `approved` and makes it the active one. Writes audit log.

---

## 10) Targets (أهداف الدكتور لكل مريض)
### GET /api/targets?patient_id=
### PUT /api/targets/:patient_id  (doctor)
Body:
```json
{
  "targets": [
    { "key":"potassium_mg_per_day", "label":"أقصى بوتاسيوم/يوم", "value":2000, "unit":"mg" },
    { "key":"sodium_mg_per_day", "label":"أقصى صوديوم/يوم", "value":2000, "unit":"mg" },
    { "key":"phosphorus_mg_per_day", "label":"أقصى فوسفور/يوم", "value":800, "unit":"mg" },
    { "key":"fluid_ml_per_day", "label":"أقصى سوائل/يوم", "value":1000, "unit":"ml" }
  ]
}
```

---

## 11) Audit Log
### GET /api/audit?patient_id=&limit=100
Response items:
```json
{ "id":"log1", "at":"2026-12-11T10:00:00Z", "actor": {"id":"u3","role":"doctor","name":"د. أحمد"}, "action":"rules.approved", "entity":"ruleset", "entity_id":"v2", "summary":"اعتماد قواعد النسخة 2", "meta":{} }
```

---

## 12) AI Endpoints (Person 3)

### POST /api/ai/voice/checkin  (multipart)
Form: `audio` file, `language=ar-EG`, `patient_id`
Response:
```json
{
  "transcript": "رجلي وارمة ونفسي مقطوع من امبارح",
  "fields": {
    "edema": {"value":"نعم","confidence":0.96},
    "shortness_of_breath": {"value":"نعم","confidence":0.95},
    "fever": {"value":"لا","confidence":0.82},
    "pain": {"value":"لا","confidence":0.80},
    "since_when": {"value":"من امبارح","confidence":0.93},
    "severity": {"value":"متوسط","confidence":0.62}
  },
  "needs_confirmation": ["severity"],
  "engine": "whisper+rules-extractor-v1"
}
```
> الملف الصوتي يُحذف بعد المعالجة. لا تشخيص/لا دوا.

### POST /api/ai/ocr/lab  (multipart)
Form: `image`, `patient_id`
Response:
```json
{
  "items": [
    {"test_name":"Potassium","value":5.8,"unit":"mmol/L","date":"2026-12-10","confidence":0.91}
  ],
  "needs_confirmation": false
}
```
> الصورة لا تُخزن.

### POST /api/ai/food/suggest  (multipart)
Form: `image`
Response:
```json
{
  "suggestions": [
    {"food_id":"foul_medames","name_ar":"فول مدمس","confidence":0.88},
    {"food_id":"baladi_bread","name_ar":"عيش بلدي","confidence":0.74}
  ],
  "source":"food_table_v1"
}
```

### POST /api/ai/food/calculate
Body:
```json
{ "items":[{"food_id":"foul_medames","grams":200},{"food_id":"baladi_bread","grams":90}] }
```
Response:
```json
{
  "items":[
    {"food_id":"foul_medames","name_ar":"فول مدمس","grams":200,"sodium_mg":280,"potassium_mg":460,"phosphorus_mg":200,"protein_g":14.0,"source":"food_table_v1"},
    {"food_id":"baladi_bread","name_ar":"عيش بلدي","grams":90,"sodium_mg":239.4,"potassium_mg":99.9,"phosphorus_mg":80.1,"protein_g":7.2,"source":"food_table_v1"}
  ],
  "totals":{"sodium_mg":519.4,"potassium_mg":559.9,"phosphorus_mg":280.1,"protein_g":21.2},
  "missing":[],"unknown_items":[],
  "source":"food_table_v1"
}
```
> صنف ناقص من الجدول => يظهر في `unknown_items` ولا يتحسب كصفر.

---

## DB Schema (logical)

### users
id, name, phone(unique), password_hash, role(patient|caregiver|doctor), language(ar|en), created_at

### links
id, patient_id, caregiver_id, invite_code, status(active|revoked|pending), can_view, can_edit_meds, can_ack_alerts, created_at

### medications
id, patient_id, name, dose_label, times_json, notes, active, created_at

### dose_logs
id, medication_id, patient_id, scheduled_at, status(taken|missed|snoozed), logged_at, logged_by

### dialysis_sessions
id, patient_id, scheduled_at, location, notes, status, created_at

### labs
id, patient_id, test_name, value, unit, taken_at, source(manual|ocr), confirmed, created_at

### meals
id, patient_id, items_json, totals_json, source_refs_json, photo_url, confirmed, created_at

### checkins
id, patient_id, source, raw_text, fields_json, confirmed, triage, color, next_step, reason, matched_rule_id, matched_rule_version, engine_version, created_at

### alerts
id, patient_id, checkin_id, triage, message, status(open|acknowledged|escalated|closed), assigned_caregiver_id, ack_by, ack_at, ack_action, escalation_minutes, created_at

### rulesets
id, version(int), status(draft|approved), rules_json, notes, created_by, approved_by, approved_at, created_at

### targets
id, patient_id, targets_json, updated_by, updated_at

### audit_logs
id, at, actor_id, actor_role, actor_name, action, entity, entity_id, summary, meta_json

---

## Error format
```json
{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }
```

## Demo credentials (seed)
- Doctor: `01000000099` / `demo1234` (د. أحمد حسن)
- Patient: `01000000001` / `demo1234` (عم محمد)
- Caregiver: `01000000002` / `demo1234` (منى - بنته)
- Caregiver 2: `01000000003` / `demo1234` (أحمد - ابنه)
