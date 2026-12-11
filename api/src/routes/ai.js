import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { authRequired } from '../lib/auth.js';
import { extractFieldsFromTranscript } from '../services/aiExtractor.js';
import { FOOD_TABLE, FOOD_TABLE_VERSION, searchFoods, findFoodById } from '../services/foodTable.js';
import { calculateMeal } from '../services/foodCalc.js';

const router = Router();
const upload = multer({ dest: path.join(os.tmpdir(), 'renal-compass-uploads'), limits: { fileSize: 15 * 1024 * 1024 } });

function cleanupFile(file) {
  if (file?.path) {
    fs.promises.unlink(file.path).catch(() => {});
  }
}

// POST /api/ai/voice/checkin
// Accepts multipart (audio) OR JSON ({ transcript, text })
// Privacy: audio file is deleted immediately after processing.
router.post('/voice/checkin', authRequired, upload.single('audio'), async (req, res) => {
  const file = req.file;
  try {
    let transcript = (req.body?.transcript || req.body?.text || '').trim();
    const language = req.body?.language || 'ar-EG';

    // If an audio file was uploaded but no transcript provided:
    // We don't have a local STT engine in this demo environment.
    // The mobile/web client should use Web Speech API for real-time STT and send transcript here.
    // We still delete the audio file immediately (privacy rule).
    if (!transcript && file) {
      cleanupFile(file);
      return res.status(422).json({
        error: {
          code: 'TRANSCRIPT_REQUIRED',
          message: 'لم يتم توفير نص. استخدم ميكروفون المتصفح (Web Speech API) لإرسال النص، أو اكتب/عدّل النص يدويًا. ملف الصوت تم حذفه ولم يتم تخزينه.'
        },
        privacy: { audio_stored: false }
      });
    }

    // Cleanup audio if any (we never store it)
    cleanupFile(file);

    if (!transcript) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'transcript (or text) is required' } });
    }

    const extraction = extractFieldsFromTranscript(transcript);

    res.json({
      transcript: extraction.transcript,
      fields: extraction.field_confidence,
      // flat fields for convenience
      fields_flat: extraction.fields,
      needs_confirmation: extraction.needs_confirmation,
      engine: extraction.engine,
      language,
      safety: extraction.safety,
      privacy: { audio_stored: false }
    });
  } catch (e) {
    cleanupFile(file);
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Voice extraction failed' } });
  }
});

// POST /api/ai/ocr/lab
// Accepts multipart (image) OR JSON ({ text }) for demo/testing.
// Privacy: image is deleted immediately after processing.
router.post('/ocr/lab', authRequired, upload.single('image'), async (req, res) => {
  const file = req.file;
  try {
    const textInput = (req.body?.text || '').trim();

    // Always delete the uploaded image after "processing" (privacy rule)
    if (file) cleanupFile(file);

    // If structured text is provided, parse it (simple parser for demo)
    // Supports lines like: "Potassium 5.8 mmol/L" or "البوتاسيوم 5.8"
    const items = [];
    if (textInput) {
      items.push(...parseLabText(textInput));
    }

    // If nothing parsed, return an empty-but-confirmable structure
    // (Real OCR engine like Tesseract/Google Vision can be plugged here)
    if (items.length === 0) {
      return res.json({
        items: [],
        needs_confirmation: true,
        message: 'لم يتم استخراج قيم تلقائيًا. أدخل القيم يدويًا أو أرفق نصًا واضحًا. الصورة لم يتم تخزينها.',
        engine: 'ocr-placeholder-v1',
        privacy: { image_stored: false }
      });
    }

    res.json({
      items,
      needs_confirmation: true, // ALWAYS require confirmation before save (rule)
      engine: 'ocr-text-parser-v1',
      privacy: { image_stored: false }
    });
  } catch (e) {
    if (file) cleanupFile(file);
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'OCR failed' } });
  }
});

function parseLabText(text) {
  const items = [];
  const lines = text.split(/\n|,|؛/).map(s => s.trim()).filter(Boolean);

  const knownTests = [
    { names: ['potassium', 'k', 'بوتاسيوم', 'البوتاسيوم'], test_name: 'Potassium', unit: 'mmol/L' },
    { names: ['sodium', 'na', 'صوديوم', 'الصوديوم'], test_name: 'Sodium', unit: 'mmol/L' },
    { names: ['creatinine', 'كرياتينين', 'الكرياتينين'], test_name: 'Creatinine', unit: 'mg/dL' },
    { names: ['urea', 'يوريا', 'اليوريا', 'bun'], test_name: 'Urea', unit: 'mg/dL' },
    { names: ['phosphorus', 'phosphate', 'فوسفور', 'الفوسفور'], test_name: 'Phosphorus', unit: 'mg/dL' },
    { names: ['calcium', 'كالسيوم', 'الكالسيوم'], test_name: 'Calcium', unit: 'mg/dL' },
    { names: ['hemoglobin', 'hb', 'هيموجلوبين', 'الهيموجلوبين'], test_name: 'Hemoglobin', unit: 'g/dL' },
    { names: ['albumin', 'ألبومين', 'الالبومين'], test_name: 'Albumin', unit: 'g/dL' },
  ];

  for (const line of lines) {
    const lower = line.toLowerCase();
    for (const test of knownTests) {
      if (test.names.some(n => lower.includes(n.toLowerCase()))) {
        // extract number
        const m = line.match(/(\d+(?:[.,]\d+)?)/);
        if (m) {
          const value = parseFloat(m[1].replace(',', '.'));
          // try to detect unit
          let unit = test.unit;
          const unitMatch = line.match(/(mmol\/l|mg\/dl|g\/dl|meq\/l|%)/i);
          if (unitMatch) unit = unitMatch[1];
          items.push({ test_name: test.test_name, value, unit, date: new Date().toISOString().slice(0,10), confidence: 0.85 });
        }
        break;
      }
    }
  }

  // de-dupe by test_name
  const seen = new Set();
  return items.filter(it => { const k = it.test_name; if (seen.has(k)) return false; seen.add(k); return true; });
}

// POST /api/ai/food/suggest
// Accepts multipart (image) OR JSON ({ hint, query })
// Returns suggested items from the food table. User must confirm.
router.post('/food/suggest', authRequired, upload.single('image'), async (req, res) => {
  const file = req.file;
  try {
    // do not store image
    if (file) cleanupFile(file);

    const hint = (req.body?.hint || req.body?.query || req.body?.name || '').trim();
    let suggestions = [];

    if (hint) {
      const matches = searchFoods(hint);
      suggestions = matches.slice(0, 8).map((f, i) => ({
        food_id: f.id,
        name_ar: f.name_ar,
        name_en: f.name_en,
        confidence: Math.max(0.5, 0.95 - i * 0.05),
      }));
    }

    // If no hint, return common Egyptian foods as suggestions (user picks)
    if (suggestions.length === 0) {
      const commonIds = ['foul_medames', 'baladi_bread', 'taameya', 'white_rice_cooked', 'boiled_egg', 'white_cheese', 'grilled_chicken', 'salad_green'];
      suggestions = commonIds.map(id => findFoodById(id)).filter(Boolean).map((f, i) => ({
        food_id: f.id,
        name_ar: f.name_ar,
        name_en: f.name_en,
        confidence: Math.max(0.4, 0.7 - i * 0.03),
      }));
    }

    res.json({
      suggestions,
      source: FOOD_TABLE_VERSION,
      needs_confirmation: true,
      message: 'اختار الأصناف الصحيحة وأكدها قبل الحساب. الاقتراح من جدول الأكل فقط.',
      privacy: { image_stored: false }
    });
  } catch (e) {
    if (file) cleanupFile(file);
    console.error(e);
    res.status(500).json({ error: { code: 'SERVER_ERROR', message: 'Food suggest failed' } });
  }
});

// POST /api/ai/food/calculate
router.post('/food/calculate', authRequired, async (req, res) => {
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

export default router;
