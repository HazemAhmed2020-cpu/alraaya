import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, TouchableOpacity } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api, getBaseUrlSync, getTokenSync } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Btn, Input, Label, Badge, Spacer, Loading } from '../components/UI';

const TESTS = ['Potassium', 'Sodium', 'Creatinine', 'Hemoglobin', 'Phosphorus', 'Urea', 'Calcium', 'Albumin'];

export default function LabsScreen() {
  const { activePatientId } = useAuth();
  const [labs, setLabs] = useState<any[]>([]);
  const [series, setSeries] = useState<any[]>([]);
  const [selectedTest, setSelectedTest] = useState('Potassium');
  const [loading, setLoading] = useState(true);

  // manual entry
  const [testName, setTestName] = useState('Potassium');
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState('mmol/L');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [confirmMode, setConfirmMode] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!activePatientId) { setLoading(false); return; }
    try {
      const [l, s] = await Promise.all([
        api.getLabs(activePatientId),
        api.getLabSeries(activePatientId, selectedTest),
      ]);
      setLabs(l.labs || []);
      setSeries(s.series || []);
    } catch (e: any) {
      // ignore
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [activePatientId, selectedTest]);

  function startManualConfirm() {
    const v = Number(value);
    if (!testName || !value || Number.isNaN(v)) { Alert.alert('مطلوب', 'أدخل اسم التحليل والقيمة بشكل صحيح.'); return; }
    setConfirmMode({ test_name: testName, value: v, unit, taken_at: date, source: 'manual' });
  }

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('صلاحية', 'نحتاج صلاحية الوصول للصور.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets?.[0]?.uri) return;

    // We call OCR endpoint. In this environment the endpoint deletes the image and may return empty.
    // We still show a confirm form for the user to fill/confirm.
    try {
      setLoading(true);
      // Send as multipart
      const form = new FormData();
      // @ts-ignore
      form.append('image', { uri: res.assets[0].uri, name: 'lab.jpg', type: 'image/jpeg' });
      form.append('patient_id', activePatientId || '');
      const base = getBaseUrlSync();
      const token = getTokenSync();
      const r = await fetch(`${base}/ai/ocr/lab`, { method: 'POST', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: form });
      const data = await r.json();
      const item = data.items?.[0];
      setConfirmMode({
        test_name: item?.test_name || testName,
        value: item?.value ?? '',
        unit: item?.unit || unit,
        taken_at: item?.date || date,
        source: 'ocr',
        note: data.items?.length ? 'تم استخراج قيم (راجعها قبل الحفظ).' : 'لم يتم استخراج القيم تلقائيًا — أدخلها يدويًا ثم أكد. الصورة لم تُخزّن.',
      });
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setLoading(false); }
  }

  async function confirmSave() {
    if (!activePatientId || !confirmMode) return;
    const v = Number(confirmMode.value);
    if (Number.isNaN(v)) { Alert.alert('خطأ', 'القيمة لازم تكون رقم.'); return; }
    setSaving(true);
    try {
      await api.createLab({
        patient_id: activePatientId,
        test_name: confirmMode.test_name,
        value: v,
        unit: confirmMode.unit,
        taken_at: confirmMode.taken_at,
        source: confirmMode.source,
        confirmed: true,
      });
      Alert.alert('تم', 'تم حفظ نتيجة التحليل بعد التأكيد.');
      setConfirmMode(null);
      setValue('');
      load();
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setSaving(false); }
  }

  const maxVal = Math.max(...series.map((s: any) => Number(s.value)), 1);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Title>التحاليل</Title>
      <Sub>سجّل النتيجة يدويًا أو بصورة، راجعها، ثم أكد الحفظ. الرسم يوضح التغير.</Sub>
      <Spacer />

      <Card>
        <Text style={styles.sectionTitle}>إضافة نتيجة</Text>
        <Label>اسم التحليل</Label>
        <View style={styles.chipRow}>
          {TESTS.map(t => (
            <TouchableOpacity key={t} onPress={() => { setTestName(t); setUnit(defaultUnit(t)); }} style={[styles.chip, testName === t && styles.chipActive]}>
              <Text style={[styles.chipText, testName === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Label>القيمة</Label>
        <Input value={value} onChangeText={setValue} placeholder="مثال: 5.8" keyboardType="numeric" />
        <Label>الوحدة</Label>
        <Input value={unit} onChangeText={setUnit} placeholder="mmol/L" />
        <Label>التاريخ</Label>
        <Input value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" />
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn title="مراجعة وحفظ (يدوي)" onPress={startManualConfirm} /></View>
          <View style={{ flex: 1 }}><Btn title="صورة التحليل (OCR)" tone="secondary" onPress={pickImage} /></View>
        </View>
      </Card>

      {confirmMode && (
        <Card style={{ borderColor: '#f0d9a8', backgroundColor: '#fffaf0' }}>
          <Text style={styles.sectionTitle}>تأكيد قبل الحفظ</Text>
          {confirmMode.note ? <Text style={{ color: '#7a5a2a', textAlign: 'right', marginBottom: 10, lineHeight: 22 }}>{confirmMode.note}</Text> : null}
          <Label>التحليل</Label>
          <Input value={confirmMode.test_name} onChangeText={(v: string) => setConfirmMode({ ...confirmMode, test_name: v })} />
          <Label>القيمة</Label>
          <Input value={String(confirmMode.value)} onChangeText={(v: string) => setConfirmMode({ ...confirmMode, value: v })} keyboardType="numeric" />
          <Label>الوحدة</Label>
          <Input value={confirmMode.unit} onChangeText={(v: string) => setConfirmMode({ ...confirmMode, unit: v })} />
          <Label>التاريخ</Label>
          <Input value={confirmMode.taken_at} onChangeText={(v: string) => setConfirmMode({ ...confirmMode, taken_at: v })} />
          <Text style={styles.note}>لن يتم الحفظ إلا بعد التأكيد. صورة التحليل لا تُخزّن.</Text>
          <Spacer h={6} />
          <Btn title={saving ? 'جارٍ الحفظ...' : 'تأكيد وحفظ'} onPress={confirmSave} disabled={saving} />
          <Btn title="إلغاء" tone="ghost" onPress={() => setConfirmMode(null)} />
        </Card>
      )}

      <Card>
        <Text style={styles.sectionTitle}>الرسم البياني</Text>
        <View style={styles.chipRow}>
          {TESTS.map(t => (
            <TouchableOpacity key={t} onPress={() => setSelectedTest(t)} style={[styles.chip, selectedTest === t && styles.chipActive]}>
              <Text style={[styles.chipText, selectedTest === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {series.length === 0 ? <Text style={styles.muted}>لا توجد قراءات كافية لـ {selectedTest}.</Text> : (
          <View style={{ marginTop: 10 }}>
            {series.map((s: any, i: number) => {
              const pct = Math.max(8, (Number(s.value) / maxVal) * 100);
              return (
                <View key={i} style={styles.barRow}>
                  <Text style={styles.barDate}>{String(s.date).slice(0, 10)}</Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.barVal}>{s.value} {s.unit}</Text>
                </View>
              );
            })}
          </View>
        )}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>آخر النتائج</Text>
        {loading ? <Loading /> : labs.length === 0 ? <Text style={styles.muted}>لا توجد نتائج مسجلة.</Text> : labs.slice(0, 10).map((l: any) => (
          <View key={l.id} style={styles.labRow}>
            <Badge text={l.confirmed ? 'مؤكد' : 'غير مؤكد'} color={l.confirmed ? 'green' : 'gray'} />
            <View style={{ flex: 1 }}>
              <Text style={styles.labName}>{l.testName}</Text>
              <Text style={styles.labSub}>{new Date(l.takenAt).toLocaleDateString('ar-EG')} · {l.source === 'ocr' ? 'OCR' : 'يدوي'}</Text>
            </View>
            <Text style={styles.labVal}>{l.value} {l.unit}</Text>
          </View>
        ))}
      </Card>
    </ScrollView>
  );
}

function defaultUnit(test: string) {
  const map: any = { Potassium: 'mmol/L', Sodium: 'mmol/L', Creatinine: 'mg/dL', Hemoglobin: 'g/dL', Phosphorus: 'mg/dL', Urea: 'mg/dL', Calcium: 'mg/dL', Albumin: 'g/dL' };
  return map[test] || '';
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 10 },
  chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  chip: { paddingVertical: 7, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#f0f5f3', borderWidth: 1, borderColor: '#e1ebe8' },
  chipActive: { backgroundColor: '#e7f3f0', borderColor: '#1a7a6a' },
  chipText: { fontSize: 12, color: '#56706a', fontWeight: '700' },
  chipTextActive: { color: '#1a7a6a' },
  muted: { color: '#6a817c', textAlign: 'right' },
  barRow: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 10, gap: 8 },
  barDate: { width: 78, fontSize: 11, color: '#6a817c', textAlign: 'right' },
  barTrack: { flex: 1, height: 14, backgroundColor: '#edf3f1', borderRadius: 999, overflow: 'hidden' },
  barFill: { height: 14, backgroundColor: '#1a7a6a', borderRadius: 999 },
  barVal: { width: 90, fontSize: 12, color: '#24423c', textAlign: 'left', fontWeight: '700' },
  labRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3', gap: 10 },
  labName: { fontSize: 15, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  labSub: { fontSize: 12, color: '#6a817c', textAlign: 'right', marginTop: 2 },
  labVal: { fontSize: 15, fontWeight: '800', color: '#134e45' },
  note: { fontSize: 13, color: '#7a5a2a', textAlign: 'right', lineHeight: 22 },
});
