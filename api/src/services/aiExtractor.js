/**
 * Person 3 - AI extraction helpers.
 * - Converts Egyptian Arabic symptom text into structured fields.
 * - No diagnosis, no medication suggestions.
 * - Low confidence -> needs confirmation.
 *
 * This is a deterministic extractor (works offline, no API key).
 * Can be replaced/augmented with an LLM by swapping extractFieldsFromTranscript().
 */

const YES = 'نعم';
const NO = 'لا';
const UNKNOWN = 'مش معروف';

function includesAny(text, patterns) {
  return patterns.some((p) => text.includes(p));
}

function matchSinceWhen(text) {
  const t = text;
  // order matters: more specific first
  const rules = [
    { re: /من\s*امبارح|من\s*الامبارح|امبارح|بارح/, value: 'من امبارح' },
    { re: /من\s*أول\s*امبارح|اول\s*امبارح/, value: 'من أول امبارح' },
    { re: /النهارده|النهاردة|اليوم/, value: 'النهارده' },
    { re: /من\s*ساعتين|من\s*ساعه|من\s*ساعة/, value: 'من ساعات' },
    { re: /من\s*ثلاث\s*ايام|من\s*3\s*ايام|من\s*٣\s*ايام/, value: 'من 3 أيام' },
    { re: /من\s*يومين|من\s*يومين/, value: 'من يومين' },
    { re: /من\s*اسبوع|من\s*أسبوع/, value: 'من أسبوع' },
    { re: /من\s*(\d+|[٠-٩]+)\s*يوم/, value: null }, // dynamic
    { re: /من\s*(\d+|[٠-٩]+)\s*ساع/, value: null },
  ];
  for (const r of rules) {
    const m = t.match(r.re);
    if (m) {
      if (r.value) return { value: r.value, confidence: 0.93 };
      return { value: m[0].trim(), confidence: 0.88 };
    }
  }
  // generic "من ..." fallback
  const generic = t.match(/من\s+[\u0600-\u06FF0-9٠-٩\s]{2,20}/);
  if (generic) return { value: generic[0].trim(), confidence: 0.65 };
  return { value: UNKNOWN, confidence: 0.3 };
}

function detectSeverity(text) {
  const t = text;
  if (includesAny(t, ['شديد', 'شديدة', 'جامد', 'جامدة', 'قوي', 'قوية', 'أوي', 'اوي', 'جدا', 'جدًا', 'موت', 'بموت', 'مش قادر', 'مقطوع', 'تعبان خالص', 'أوي اوي'])) {
    // "نفسي مقطوع" indicates strong symptom but severity field is separate; we still lean متوسط/شديد
    // We'll use "شديد" when explicit severe words appear, else متوسط.
  }
  const severe = includesAny(t, ['شديد', 'شديدة', 'جامد', 'جامدة', 'قوي جدا', 'أوي أوي', 'اوي اوي', 'مش قادر خالص', 'بموت']);
  const mild = includesAny(t, ['خفيف', 'خفيفة', 'بسيط', 'بسيطة', 'شوية صغيرين', 'هين']);
  const medium = includesAny(t, ['متوسط', 'متوسطة', 'مش قليل', 'لا باس', 'مش خفيف']);

  // Heuristic: "مقطوع" / "وارمة جدا" implies strong discomfort -> متوسط (safe middle, needs confirmation if unsure)
  const implicitStrong = includesAny(t, ['مقطوع', 'مقطوعة', 'وارمة أوي', 'وارم اوي', 'تعبان جدا', 'تعبانة جدا']);

  if (severe) return { value: 'شديد', confidence: 0.86 };
  if (implicitStrong) return { value: 'متوسط', confidence: 0.62 }; // low-ish confidence -> confirm
  if (medium) return { value: 'متوسط', confidence: 0.84 };
  if (mild) return { value: 'خفيف', confidence: 0.84 };
  return { value: UNKNOWN, confidence: 0.25 };
}

function detectYesNo(text, yesPatterns, noPatterns) {
  const t = text;
  const yes = includesAny(t, yesPatterns);
  const no = includesAny(t, noPatterns);
  if (yes && !no) return { value: YES, confidence: 0.92 };
  if (no && !yes) return { value: NO, confidence: 0.88 };
  if (yes && no) return { value: UNKNOWN, confidence: 0.4 }; // conflicting
  return { value: UNKNOWN, confidence: 0.3 };
}

export function extractFieldsFromTranscript(transcript) {
  const t = (transcript || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  const raw = (transcript || '').trim();

  // Edema / swelling
  const edema = detectYesNo(
    t,
    ['ورم', 'وارم', 'وارمه', 'منتفخ', 'منتفخه', 'تورم', 'منفوخ', 'منفوخه', 'رجلين وارمه', 'رجلي وارمه', 'رجلي منتفخه'],
    ['مفيش ورم', 'مافيش ورم', 'من غير ورم', 'لا ورم']
  );

  // Shortness of breath
  const sob = detectYesNo(
    t,
    ['نفس', 'ضيق نفس', 'نفسي مقطوع', 'نفسى مقطوع', 'مقطوع', 'نهجان', 'مش قادر اتنفس', 'مش قادرة اتنفس', 'صعوبة في التنفس', 'بختنق', 'اختناق'],
    ['نفسي كويس', 'مفيش ضيق نفس', 'مافيش ضيق نفس', 'التنفس كويس']
  );
  // Special case: "نفس" alone is too generic; require stronger signals
  if (sob.value === YES) {
    const strongSob = includesAny(t, ['ضيق نفس', 'نفسي مقطوع', 'نفسى مقطوع', 'مقطوع', 'نهجان', 'مش قادر اتنفس', 'مش قادرة اتنفس', 'بختنق', 'اختناق', 'صعوبة في التنفس', 'نفسي ضيق']);
    if (!strongSob) {
      // weak signal only
      sob.confidence = Math.min(sob.confidence, 0.55);
    }
  }

  // Fever
  const fever = detectYesNo(
    t,
    ['سخونيه', 'سخونة', 'حراره', 'حرارة', 'سخن', 'حمى', 'عندي سخونيه', 'عندي حرارة'],
    ['مفيش سخونيه', 'مافيش سخونيه', 'مفيش حرارة', 'مافيش حرارة', 'حرارتي طبيعيه']
  );

  // Pain
  const pain = detectYesNo(
    t,
    ['الم', 'وجع', 'بيوجعني', 'يوجع', 'وجعاني', 'بطني بتوجع', 'صدري بيوجعني', 'راسي بتوجعني'],
    ['مفيش الم', 'مافيش الم', 'مفيش وجع', 'مافيش وجع', 'من غير الم']
  );

  const sinceWhen = matchSinceWhen(t);
  const severity = detectSeverity(t);

  // Notes: keep raw transcript as note context, not diagnosis
  const notes = raw.length > 0 ? raw : '';

  // If the text explicitly says "مافيش أعراض" / "كويس"
  const allGood = includesAny(t, ['مفيش اعراض', 'مافيش اعراض', 'كويس الحمدلله', 'تمام', 'ولا حاجه', 'مفيش حاجه']);
  if (allGood) {
    if (edema.value === UNKNOWN) { edema.value = NO; edema.confidence = 0.75; }
    if (sob.value === UNKNOWN) { sob.value = NO; sob.confidence = 0.75; }
    if (fever.value === UNKNOWN) { fever.value = NO; fever.confidence = 0.75; }
    if (pain.value === UNKNOWN) { pain.value = NO; pain.confidence = 0.75; }
    if (severity.value === UNKNOWN) { severity.value = 'خفيف'; severity.confidence = 0.6; }
    if (sinceWhen.value === UNKNOWN) { sinceWhen.value = 'النهارده'; sinceWhen.confidence = 0.55; }
  }

  // Conservative defaults: if user mentioned specific symptoms but didn't mention others,
  // mark others as NO with moderate confidence (common in symptom check-ins).
  const mentionedAnySymptom = [edema, sob, fever, pain].some((x) => x.value === YES);
  if (mentionedAnySymptom) {
    if (fever.value === UNKNOWN) { fever.value = NO; fever.confidence = 0.7; }
    if (pain.value === UNKNOWN) { pain.value = NO; pain.confidence = 0.7; }
    if (edema.value === UNKNOWN) { edema.value = NO; edema.confidence = 0.65; }
    if (sob.value === UNKNOWN) { sob.value = NO; sob.confidence = 0.65; }
    if (sinceWhen.value === UNKNOWN) { sinceWhen.value = UNKNOWN; sinceWhen.confidence = 0.25; }
    if (severity.value === UNKNOWN) { severity.value = 'متوسط'; severity.confidence = 0.55; }
  }

  const fields = {
    edema: edema.value,
    shortness_of_breath: sob.value,
    fever: fever.value,
    pain: pain.value,
    since_when: sinceWhen.value,
    severity: severity.value,
    notes,
  };

  const fieldConfidence = {
    edema: { value: edema.value, confidence: round2(edema.confidence) },
    shortness_of_breath: { value: sob.value, confidence: round2(sob.confidence) },
    fever: { value: fever.value, confidence: round2(fever.confidence) },
    pain: { value: pain.value, confidence: round2(pain.confidence) },
    since_when: { value: sinceWhen.value, confidence: round2(sinceWhen.confidence) },
    severity: { value: severity.value, confidence: round2(severity.confidence) },
  };

  const needs_confirmation = Object.entries(fieldConfidence)
    .filter(([, v]) => v.confidence < 0.75 || v.value === UNKNOWN)
    .map(([k]) => k);

  return {
    transcript: raw,
    fields,
    field_confidence: fieldConfidence,
    needs_confirmation,
    engine: 'rules-extractor-v1-ar-eg',
    safety: { no_diagnosis: true, no_medication_advice: true }
  };
}

function round2(n) { return Math.round(n * 100) / 100; }
