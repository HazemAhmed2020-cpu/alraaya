import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform, ScrollView, TextInput } from 'react-native';
import * as Speech from 'expo-speech';
import { api } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Btn, Input, Label, Badge, Spacer, Loading } from '../components/UI';
import type { CheckinFields, CheckinEvaluateResponse } from '../types';

type Step = 'input' | 'confirm' | 'result';

const YES_NO = ['نعم', 'لا', 'مش معروف'];
const SEVERITY = ['خفيف', 'متوسط', 'شديد', 'مش معروف'];

function emptyFields(): CheckinFields {
  return { edema: 'مش معروف', shortness_of_breath: 'مش معروف', fever: 'مش معروف', pain: 'مش معروف', since_when: 'مش معروف', severity: 'مش معروف', notes: '' };
}

export default function CheckinScreen() {
  const { activePatientId } = useAuth();
  const [step, setStep] = useState<Step>('input');
  const [transcript, setTranscript] = useState('');
  const [fields, setFields] = useState<CheckinFields>(emptyFields());
  const [needsConfirm, setNeedsConfirm] = useState<string[]>([]);
  const [extracting, setExtracting] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState<CheckinEvaluateResponse | null>(null);
  const [listening, setListening] = useState(false);

  const questions = [
    { key: 'edema', label: 'هل فيه تورم في الرجلين أو الجسم؟', speak: 'هل فيه تورم في الرجلين أو الجسم؟' },
    { key: 'shortness_of_breath', label: 'هل فيه ضيق نفس أو صعوبة في التنفس؟', speak: 'هل فيه ضيق نفس أو صعوبة في التنفس؟' },
    { key: 'fever', label: 'هل فيه سخونية أو حرارة؟', speak: 'هل فيه سخونية أو حرارة؟' },
    { key: 'pain', label: 'هل فيه ألم؟', speak: 'هل فيه ألم؟' },
    { key: 'since_when', label: 'الأعراض دي من إمتى؟', speak: 'الأعراض دي من إمتى؟' },
    { key: 'severity', label: 'الشدة قد إيه؟ (خفيف / متوسط / شديد)', speak: 'الشدة قد إيه؟ خفيف، متوسط، ولا شديد؟' },
  ] as const;

  function speak(text: string) {
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && (window as any).speechSynthesis) {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'ar-EG';
        u.rate = 0.9;
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        return;
      }
      Speech.speak(text, { language: 'ar', rate: 0.9 });
    } catch (e) {
      // ignore
    }
  }

  function startDictation() {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SR) {
        Alert.alert('غير متاح', 'التعرف على الصوت غير متاح في هذا المتصفح. اكتب الأعراض يدويًا.');
        return;
      }
      const rec = new SR();
      rec.lang = 'ar-EG';
      rec.interimResults = true;
      rec.continuous = false;
      let finalText = '';
      setListening(true);
      rec.onresult = (event: any) => {
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const t = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += t + ' ';
          else interim += t;
        }
        setTranscript((finalText + interim).trim());
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
      return;
    }
    Alert.alert('تسجيل الصوت', 'على نسخة الموبايل الأصلية يمكن ربط تسجيل الصوت بمحرك STT. حاليًا استخدم الكتابة أو ميكروفون المتصفح في نسخة الويب.');
  }

  async function extractFromTranscript() {
    if (!transcript.trim()) {
      Alert.alert('مطلوب', 'اكتب أو سجّل الأعراض الأول.');
      return;
    }
    setExtracting(true);
    try {
      const res = await api.voiceCheckin(transcript.trim(), activePatientId || undefined);
      const flat = res.fields_flat || {};
      setFields({
        edema: flat.edema || 'مش معروف',
        shortness_of_breath: flat.shortness_of_breath || 'مش معروف',
        fever: flat.fever || 'مش معروف',
        pain: flat.pain || 'مش معروف',
        since_when: flat.since_when || 'مش معروف',
        severity: flat.severity || 'مش معروف',
        notes: flat.notes || transcript.trim(),
      });
      setNeedsConfirm(res.needs_confirmation || []);
      setStep('confirm');
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setExtracting(false); }
  }

  function goToManualConfirm() {
    setNeedsConfirm([]);
    setStep('confirm');
  }

  async function evaluate() {
    if (!activePatientId) { Alert.alert('خطأ', 'لا يوجد مريض مرتبط.'); return; }
    // basic validation: no empty
    const required: (keyof CheckinFields)[] = ['edema', 'shortness_of_breath', 'fever', 'pain', 'since_when', 'severity'];
    for (const k of required) {
      if (!fields[k] || String(fields[k]).trim() === '') {
        Alert.alert('ناقص', 'من فضلك كمّل كل الحقول أو اختر "مش معروف".');
        return;
      }
    }
    setEvaluating(true);
    try {
      const res = await api.evaluateCheckin({
        patient_id: activePatientId,
        source: transcript.trim() ? 'voice' : 'manual',
        raw_text: transcript.trim(),
        fields,
        confirmed: true,
      });
      setResult(res);
      setStep('result');
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setEvaluating(false); }
  }

  function reset() {
    setStep('input');
    setTranscript('');
    setFields(emptyFields());
    setNeedsConfirm([]);
    setResult(null);
  }

  if (step === 'result' && result) {
    const color = result.color === 'red' ? 'red' : result.color === 'orange' ? 'orange' : result.color === 'green' ? 'green' : 'gray';
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Title>نتيجة التقييم</Title>
        <Sub>النتيجة مبنية على قواعد معتمدة من الدكتور — وليست تشخيصًا.</Sub>
        <Spacer />
        <Card style={{ borderColor: color === 'red' ? '#f2cfcf' : color === 'orange' ? '#f5dfc5' : color === 'green' ? '#cfe8db' : '#dde5e3', backgroundColor: color === 'red' ? '#fff8f8' : color === 'orange' ? '#fffaf4' : color === 'green' ? '#f7fcfa' : '#fbfcfc' }}>
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <Badge text={result.triage} color={color as any} />
          </View>
          <Text style={styles.resultLabel}>السبب</Text>
          <Text style={styles.resultValue}>{result.reason}</Text>
          <Spacer h={10} />
          <Text style={styles.resultLabel}>الخطوة الجاية</Text>
          <Text style={styles.resultValue}>{result.next_step}</Text>
          <Spacer h={10} />
          <Text style={styles.resultLabel}>رقم القاعدة</Text>
          <Text style={styles.resultValue}>{result.matched_rule?.id} v{result.matched_rule?.version} — {result.matched_rule?.name}</Text>
          {result.alert_created && (
            <View style={{ marginTop: 14, padding: 12, backgroundColor: '#fff0f0', borderRadius: 10 }}>
              <Text style={{ color: '#b33a3a', fontWeight: '700', textAlign: 'right' }}>تم إنشاء تنبيه للمرافقين.</Text>
            </View>
          )}
        </Card>
        <Btn title="تسجيل Check-in جديد" onPress={reset} />
        <Btn title="رجوع" tone="ghost" onPress={reset} />
      </ScrollView>
    );
  }

  if (step === 'confirm') {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Title>فهمت كده، صح؟</Title>
        <Sub>راجع البيانات وعدّلها لو محتاجة تصحيح. مفيش حفظ أو تقييم قبل التأكيد.</Sub>
        <Spacer />
        <Card>
          {questions.map((q) => (
            <FieldRow
              key={q.key}
              label={q.label}
              value={(fields as any)[q.key]}
              options={q.key === 'severity' ? SEVERITY : q.key === 'since_when' ? null : YES_NO}
              needsConfirm={needsConfirm.includes(q.key)}
              onChange={(v: string) => setFields(prev => ({ ...prev, [q.key]: v }))}
            />
          ))}
          <Label>ملاحظات (اختياري)</Label>
          <Input value={fields.notes || ''} onChangeText={(v: string) => setFields(prev => ({ ...prev, notes: v }))} placeholder="أي معلومة زيادة" multiline />
        </Card>
        {needsConfirm.length > 0 && (
          <Card style={{ backgroundColor: '#fffaf0', borderColor: '#f0d9a8' }}>
            <Text style={{ color: '#8a5a1a', textAlign: 'right', lineHeight: 22, fontWeight: '600' }}>
              فيه حقول محتاجة تأكيد منك: {needsConfirm.map(k => questions.find(q=>q.key===k)?.label || k).join('، ')}
            </Text>
          </Card>
        )}
        <Btn title={evaluating ? 'جارٍ التقييم...' : 'تأكيد وتقييم'} onPress={evaluate} disabled={evaluating} />
        <Btn title="رجوع للتعديل" tone="secondary" onPress={() => setStep('input')} />
      </ScrollView>
    );
  }

  // input step
  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Title>تسجيل الأعراض (Check-in)</Title>
      <Sub>احكي اللي حاسس بيه بصوتك أو بالكتابة. التطبيق هيفهم الكلام ويعرضهولك قبل ما يتسجل.</Sub>
      <Spacer />

      <Card>
        <Text style={styles.sectionTitle}>1) احكي الأعراض</Text>
        <Text style={styles.hint}>مثال: "رجلي وارمة ونفسي مقطوع من امبارح"</Text>
        <Spacer h={8} />
        <TextInput
          value={transcript}
          onChangeText={setTranscript}
          placeholder="اكتب الأعراض هنا..."
          multiline
          style={styles.textArea}
          placeholderTextColor="#8aa39b"
        />
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Btn title={listening ? '🎙️ بيسمع...' : '🎙️ سجّل بالصوت'} onPress={startDictation} tone="secondary" disabled={listening} />
          </View>
          <View style={{ flex: 1 }}>
            <Btn title="🔊 اقرأ السؤال" onPress={() => speak('احكي لي يا عم محمد. هل فيه تورم في الرجلين؟ هل فيه ضيق نفس؟ هل فيه سخونية أو ألم؟ ومن امتى؟')} tone="ghost" />
          </View>
        </View>
        <Spacer h={4} />
        <Btn title={extracting ? 'جارٍ الفهم...' : 'حوّل الكلام لحقول'} onPress={extractFromTranscript} disabled={extracting} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>2) أو املأ يدويًا</Text>
        <Sub>ممكن تجاوب سؤال سؤال، والنظام هيقرا السؤال بصوت لو حبيت.</Sub>
        <Spacer h={10} />
        {questions.map((q) => (
          <View key={q.key} style={{ marginBottom: 14 }}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <Text style={styles.qLabel}>{q.label}</Text>
              <TouchableOpacity onPress={() => speak(q.speak)}><Text style={{ fontSize: 18 }}>🔊</Text></TouchableOpacity>
            </View>
            {q.key === 'since_when' ? (
              <Input value={(fields as any)[q.key]} onChangeText={(v: string) => setFields(prev => ({ ...prev, [q.key]: v }))} placeholder="مثال: من امبارح" />
            ) : (
              <View style={styles.choiceRow}>
                {(q.key === 'severity' ? SEVERITY : YES_NO).map((opt) => {
                  const active = (fields as any)[q.key] === opt;
                  return (
                    <TouchableOpacity key={opt} onPress={() => setFields(prev => ({ ...prev, [q.key]: opt }))} style={[styles.choice, active && styles.choiceActive]}>
                      <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{opt}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ))}
        <Btn title="راجع الإجابات" tone="secondary" onPress={goToManualConfirm} />
      </Card>

      <Card style={{ backgroundColor: '#f7fbfa' }}>
        <Text style={styles.note}>مهم: التطبيق لا يشخّص ولا يقترح دواء. التقييم هنا حسب قواعد وافق عليها الدكتور.</Text>
      </Card>
    </ScrollView>
  );
}

function FieldRow({ label, value, options, needsConfirm, onChange }: { label: string; value: string; options: string[] | null; needsConfirm: boolean; onChange: (v: string) => void }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 6, gap: 8 }}>
        <Text style={styles.qLabel}>{label}</Text>
        {needsConfirm && <Badge text="تأكيد مطلوب" color="orange" />}
      </View>
      {options ? (
        <View style={styles.choiceRow}>
          {options.map((opt) => {
            const active = value === opt;
            return (
              <TouchableOpacity key={opt} onPress={() => onChange(opt)} style={[styles.choice, active && styles.choiceActive]}>
                <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{opt}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : (
        <Input value={value} onChangeText={onChange} placeholder="مثال: من امبارح" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 6 },
  hint: { fontSize: 13, color: '#6a817c', textAlign: 'right' },
  textArea: { backgroundColor: '#fbfdfc', borderWidth: 1, borderColor: '#d2e2dd', borderRadius: 12, padding: 14, fontSize: 15, color: '#16302a', textAlign: 'right', minHeight: 100, textAlignVertical: 'top', marginBottom: 10 },
  qLabel: { fontSize: 14, fontWeight: '700', color: '#24423c', textAlign: 'right', flex: 1 },
  choiceRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
  choice: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: '#d7e6e2', backgroundColor: '#fff' },
  choiceActive: { backgroundColor: '#e7f3f0', borderColor: '#1a7a6a' },
  choiceText: { color: '#56706a', fontWeight: '700' },
  choiceTextActive: { color: '#1a7a6a' },
  resultLabel: { fontSize: 13, color: '#6a817c', fontWeight: '700', textAlign: 'right', marginBottom: 4 },
  resultValue: { fontSize: 16, color: '#16302a', textAlign: 'right', lineHeight: 26 },
  note: { fontSize: 13, color: '#56706a', textAlign: 'right', lineHeight: 22 },
});
