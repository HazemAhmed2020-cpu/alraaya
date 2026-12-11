# Renal Compass — Software (MVP)

تطبيق متابعة لمريض الغسيل الكلوي (عربي أولًا) + لوحة دكتور ويب + API/Rules Engine.

> القاعدة الذهبية: الـ AI بيفهم كلام المريض بس. الخطورة/التنبيهات بتتحكم فيها قواعد معتمدة من الدكتور. ممنوع تشخيص أو جرعات أو حدود أكل من التطبيق.

## هيكل المشروع
```
renal-compass/
  api/       # Person 2 (Backend) — Node/Express/Prisma/SQLite + Rules Engine + AI endpoints
  console/   # Person 2 (Doctor Console) — React/Vite web dashboard
  mobile/    # Person 1 (Mobile) — Expo React Native (TypeScript)
  docs/
    api.md       # API contract + DB schema
    rules.json   # Demo ruleset (approved v2)
```

## تشغيل سريع (محلي)

### 1) Backend API
```bash
cd api
npm install
npm run db:push
npm run db:seed
npm run dev   # http://localhost:4000
```

### 2) Doctor Console (لوحة الدكتور)
```bash
cd console
npm install
npm run dev   # http://localhost:5173  (proxy to :4000)
```
أو استخدم النسخة المبنية المخدومة من الـ API: `http://localhost:4000/console/`

### 3) Mobile App (Expo)
```bash
cd mobile
npm install
npx expo start --web   # للويب
npx expo start         # للموبايل (Expo Go / emulator)
```
نسخة ويب مبنية مخدومة من الـ API: `http://localhost:4000/app/`

## حسابات الديمو
| الدور | الهاتف | كلمة المرور |
|---|---|---|
| دكتور | 01000000099 | demo1234 |
| مريض (عم محمد) | 01000000001 | demo1234 |
| مرافق (منى) | 01000000002 | demo1234 |
| مرافق (أحمد) | 01000000003 | demo1234 |

## سيناريو العرض (3 دقائق)
1. **المريض/الصوت (Person 3 + 1):** عم محمد يقول/يكتب: "رجلي وارمة ونفسي مقطوع من امبارح" → شاشة "فهمت كده، صح؟" → تأكيد.
2. **محرك القواعد (Person 2):** تقييم القاعدة `R-07 v2` → نتيجة `عاجل` + السبب + الخطوة الجاية + إنشاء تنبيه.
3. **المرافق (Person 1):** منى تستلم التنبيه وتضغط "شفته" أو "اتصل".
4. **التحاليل (Person 1):** رسم البوتاسيوم على مدار 3 شهور.
5. **الأكل (Person 3):** اختيار "فول مدمس 200جم + عيش بلدي 90جم" → حساب تلقائي + مقارنة بهدف الدكتور.
6. **الدكتور (Person 2):** تعديل قاعدة → حفظ مسودة → اعتماد → Audit Log يسجل التغيير.

## ما الذي تم تنفيذه حسب التقسيم

### Person 1 — Mobile (Expo/React Native TS)
- تسجيل/دخول + اختيار دور (مريض/مرافق) + موافقة "التطبيق مش خدمة طوارئ".
- ربط مرافق بكود دعوة + قبول + سحب صلاحية.
- الأدوية: إضافة/عرض + جرعات اليوم مع أزرار (أخدته / فوّته / أجّله). التأجيل لا يغير الجرعة.
- Check-in: كتابة + قراءة السؤال بصوت (TTS) + التقاط صوت (Web Speech API على الويب) + شاشة تأكيد "فهمت كده، صح؟" + شاشة نتيجة (لون/سبب/خطوة/رقم قاعدة).
- تنبيه المرافق: شاشة تنبيهات مع زر "شفته" وزر "اتصل".
- الأكل: اختيار/اقتراح أصناف + وزن + حساب + مقارنة بأهداف الدكتور + تأكيد قبل الحفظ.
- التحاليل: إدخال يدوي أو صورة (OCR endpoint) + تأكيد قبل الحفظ + رسم/عرض تغير القيم.
- مواعيد الغسيل: إضافة/عرض.
- الملف الشخصي + إعداد عنوان API.

### Person 2 — Backend + Doctor Console
- Express + Prisma + SQLite (قابل للتحويل لـ PostgreSQL بتغيير datasource).
- JWT auth + roles (patient/caregiver/doctor) + ربط مرافق بصلاحيات قابلة للسحب فورًا.
- Audit log لكل إجراء مهم.
- محرك قواعد: يقيّم ruleset المعتمد فقط، ترتيب ثابت، أول تطابق = النتيجة، ناقص => "ناقص" (ليس عادي)، يسجل rule_id/version.
- تنبيهات: إنشاء تنبيه عاجل + إسناد للمرافق بالترتيب + تصعيد إذا لم يرد الأول.
- لوحة دكتور ويب: نظرة عامة، Check-ins، رسوم التحاليل، تعديل/مسودة/اعتماد القواعد، أهداف المريض، Audit log.

### Person 3 — AI / Integrations
- `POST /api/ai/voice/checkin`: يستقبل transcript (أو صوت) ويستخرج حقول (تورم/نفس/سخونية/ألم/من إمتى/شدة) + confidence + needs_confirmation. لا تشخيص ولا دوا. الصوت لا يُخزن.
- `POST /api/ai/ocr/lab`: يستقبل صورة/نص، يرجع قيم قابلة للتأكيد. الصورة لا تُخزن.
- `POST /api/ai/food/suggest`: اقتراح أصناف من جدول الأكل فقط.
- `POST /api/ai/food/calculate`: حساب حتمي (value_per_100g * grams / 100). الصنف الناقص يظهر ولا يُحسب كصفر.
- `api/src/services/foodTable.js`: جدول أكل مصري (50+ صنف) مع مصدر.

## ملاحظات أمان/خصوصية
- لا تشخيص / لا جرعات / لا تغيير علاج.
- ملف الصوت وصورة التحليل لا يتم تخزينهما (تُعالج ثم تُحذف).
- لا حفظ لنتيجة OCR/Check-in قبل تأكيد المستخدم.
- CORS مفعّل للـ preview/dev؛ في الإنتاج قيّد الـ origins.

## نقاط للتطوير التالي (Production)
- ربط STT حقيقي (Whisper/API) لمسار رفع الصوت.
- ربط OCR حقيقي (Tesseract/Vision API) لاستخراج التحليل من الصورة.
- Push notifications حقيقية (FCM/Expo Notifications) للتذكير والتصعيد.
- نقل DB إلى PostgreSQL.
- Docker + CI + نشر (Vercel للكونسول / Render-Fly للـ API / EAS build للـ APK).
