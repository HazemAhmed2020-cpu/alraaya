import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Image, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Btn, Input, Label, Badge, Spacer, Loading } from '../components/UI';

type ItemRow = { food_id: string; name_ar: string; grams: string };

export default function FoodScreen() {
  const { activePatientId } = useAuth();
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [selected, setSelected] = useState<ItemRow[]>([]);
  const [calc, setCalc] = useState<any>(null);
  const [targets, setTargets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      if (!activePatientId) return;
      try {
        const t = await api.getTargets(activePatientId);
        setTargets(t.targets || []);
      } catch {}
    })();
  }, [activePatientId]);

  async function pickImage() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('صلاحية', 'نحتاج صلاحية الوصول للصور.'); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!res.canceled && res.assets?.[0]?.uri) {
      setPhotoUri(res.assets[0].uri);
      // auto suggest common items
      await suggest('فول');
    }
  }

  async function suggest(hint?: string) {
    const q = (hint ?? query).trim();
    setLoading(true);
    try {
      if (q) {
        const res = await api.suggestFood(q);
        setSuggestions(res.suggestions || []);
      } else {
        const res = await api.getFoodTable();
        setSuggestions((res.items || []).slice(0, 20));
      }
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setLoading(false); }
  }

  function addItem(food: any) {
    if (selected.find(s => s.food_id === food.food_id || s.food_id === food.id)) return;
    setSelected(prev => [...prev, { food_id: food.food_id || food.id, name_ar: food.name_ar, grams: '100' }]);
  }

  function updateGrams(food_id: string, grams: string) {
    setSelected(prev => prev.map(s => s.food_id === food_id ? { ...s, grams } : s));
  }
  function removeItem(food_id: string) {
    setSelected(prev => prev.filter(s => s.food_id !== food_id));
  }

  async function calculate() {
    const items = selected.map(s => ({ food_id: s.food_id, grams: Number(s.grams) })).filter(i => i.grams > 0);
    if (items.length === 0) { Alert.alert('مطلوب', 'اختار أصناف وأدخل الوزن.'); return; }
    setLoading(true);
    try {
      const res = await api.calculateFood(items);
      setCalc(res);
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setLoading(false); }
  }

  async function saveMeal() {
    if (!activePatientId || !calc) return;
    const items = selected.map(s => ({ food_id: s.food_id, grams: Number(s.grams) })).filter(i => i.grams > 0);
    setSaving(true);
    try {
      await api.saveMeal({ patient_id: activePatientId, items, confirmed: true, photo_url: null });
      Alert.alert('تم', 'تم حفظ الوجبة.');
      setCalc(null);
      setSelected([]);
      setPhotoUri(null);
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setSaving(false); }
  }

  function targetFor(key: string) {
    return targets.find((t: any) => t.key === key);
  }

  function renderCompare(label: string, total: number, targetKey: string) {
    const t = targetFor(targetKey);
    if (!t) return null;
    const pct = Math.round((total / Number(t.value)) * 100);
    const over = total > Number(t.value);
    return (
      <View style={styles.compareRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.compareLabel}>{label}</Text>
          <Text style={styles.compareSub}>{total} / {t.value} {t.unit} ({pct}%)</Text>
        </View>
        <Badge text={over ? 'أعلى من الهدف' : 'ضمن الهدف'} color={over ? 'red' : 'green'} />
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Title>الأكل</Title>
      <Sub>صوّر الوجبة أو ابحث عن الأصناف، أكدها، وأدخل الوزن — والحساب يتم من جدول الأكل.</Sub>
      <Spacer />

      <Card>
        <Text style={styles.sectionTitle}>1) صورة الوجبة (اختياري)</Text>
        {photoUri ? <Image source={{ uri: photoUri }} style={styles.photo} /> : null}
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn title="اختيار صورة" tone="secondary" onPress={pickImage} /></View>
          <View style={{ flex: 1 }}><Btn title="مسح الصورة" tone="ghost" onPress={() => setPhotoUri(null)} /></View>
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>2) اختر الأصناف</Text>
        <Label>ابحث في جدول الأكل المصري</Label>
        <Input value={query} onChangeText={setQuery} placeholder="مثال: فول / رز / عيش" />
        <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn title="بحث / اقتراح" tone="secondary" onPress={() => suggest()} /></View>
          <View style={{ flex: 1 }}><Btn title="عرض الشائع" tone="ghost" onPress={() => { setQuery(''); suggest(''); }} /></View>
        </View>
        {loading && <Loading />}
        <View style={{ marginTop: 8 }}>
          {suggestions.slice(0, 12).map((f: any) => (
            <TouchableOpacity key={f.food_id || f.id} style={styles.suggestRow} onPress={() => addItem(f)}>
              <Text style={{ color: '#1a7a6a', fontWeight: '800' }}>+ إضافة</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.suggestName}>{f.name_ar}</Text>
                <Text style={styles.suggestSub}>{f.name_en || ''}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>3) الأصناف المختارة (أكد الوزن)</Text>
        {selected.length === 0 ? <Text style={styles.muted}>لم يتم اختيار أصناف بعد.</Text> : selected.map((s) => (
          <View key={s.food_id} style={styles.selectedRow}>
            <TouchableOpacity onPress={() => removeItem(s.food_id)}><Text style={{ color: '#c0392b', fontWeight: '700' }}>حذف</Text></TouchableOpacity>
            <View style={{ width: 110 }}>
              <Input value={s.grams} onChangeText={(v: string) => updateGrams(s.food_id, v)} placeholder="جرام" keyboardType="numeric" style={{ marginBottom: 0 }} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.suggestName}>{s.name_ar}</Text>
              <Text style={styles.suggestSub}>الوزن بالجرام</Text>
            </View>
          </View>
        ))}
        <Spacer h={8} />
        <Btn title="احسب الوجبة" onPress={calculate} disabled={loading || selected.length === 0} />
      </Card>

      {calc && (
        <Card style={{ borderColor: '#cfe0da' }}>
          <Text style={styles.sectionTitle}>4) النتيجة (قبل الحفظ)</Text>
          <Text style={styles.hint}>المصدر: {calc.source} · نفس الوجبة = نفس الأرقام</Text>
          <Spacer h={8} />
          {calc.items.map((it: any) => (
            <View key={it.food_id} style={styles.resultItem}>
              <Text style={styles.resultName}>{it.name_ar} — {it.grams} جم</Text>
              <Text style={styles.resultVals}>صوديوم {it.sodium_mg}mg · بوتاسيوم {it.potassium_mg}mg · فوسفور {it.phosphorus_mg}mg · بروتين {it.protein_g}g</Text>
            </View>
          ))}
          {calc.unknown_items?.length > 0 && (
            <View style={{ padding: 10, backgroundColor: '#fff7ec', borderRadius: 10, marginTop: 8 }}>
              <Text style={{ color: '#9a5a12', textAlign: 'right', fontWeight: '700' }}>أصناف غير موجودة في الجدول (لم تُحسب):</Text>
              {calc.unknown_items.map((u: any, i: number) => <Text key={i} style={{ color: '#9a5a12', textAlign: 'right' }}>{u.food_id || u.name_ar || JSON.stringify(u)}</Text>)}
            </View>
          )}
          <Spacer h={10} />
          <View style={styles.totalsBox}>
            <Text style={styles.totalsTitle}>الإجمالي</Text>
            <Text style={styles.totalLine}>صوديوم: {calc.totals.sodium_mg} mg</Text>
            <Text style={styles.totalLine}>بوتاسيوم: {calc.totals.potassium_mg} mg</Text>
            <Text style={styles.totalLine}>فوسفور: {calc.totals.phosphorus_mg} mg</Text>
            <Text style={styles.totalLine}>بروتين: {calc.totals.protein_g} g</Text>
          </View>

          {targets.length > 0 && (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.sectionTitle}>مقارنة بهدف الدكتور</Text>
              {renderCompare('بوتاسيوم', calc.totals.potassium_mg, 'potassium_mg_per_day')}
              {renderCompare('صوديوم', calc.totals.sodium_mg, 'sodium_mg_per_day')}
              {renderCompare('فوسفور', calc.totals.phosphorus_mg, 'phosphorus_mg_per_day')}
              {renderCompare('بروتين', calc.totals.protein_g, 'protein_g_per_day')}
            </View>
          )}

          <Spacer h={8} />
          <Btn title={saving ? 'جارٍ الحفظ...' : 'تأكيد وحفظ الوجبة'} onPress={saveMeal} disabled={saving} />
          <Btn title="تعديل" tone="secondary" onPress={() => setCalc(null)} />
        </Card>
      )}

      <Card style={{ backgroundColor: '#f7fbfa' }}>
        <Text style={styles.note}>ملاحظة: الحساب من جدول الأكل فقط. أي صنف غير موجود يظهر ولا يُحسب كصفر. الحدود أهداف متابعة يحددها الدكتور.</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 8 },
  hint: { fontSize: 12, color: '#6a817c', textAlign: 'right' },
  photo: { width: '100%', height: 180, borderRadius: 12, marginBottom: 10, backgroundColor: '#eee' },
  suggestRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3', gap: 10 },
  suggestName: { fontSize: 15, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  suggestSub: { fontSize: 12, color: '#6a817c', textAlign: 'right' },
  selectedRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  muted: { color: '#6a817c', textAlign: 'right' },
  resultItem: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#eef3f1' },
  resultName: { fontSize: 14, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  resultVals: { fontSize: 12, color: '#56706a', textAlign: 'right', marginTop: 3 },
  totalsBox: { backgroundColor: '#f3f9f7', borderRadius: 12, padding: 14 },
  totalsTitle: { fontSize: 16, fontWeight: '800', color: '#134e45', textAlign: 'right', marginBottom: 8 },
  totalLine: { fontSize: 14, color: '#24423c', textAlign: 'right', marginBottom: 4 },
  compareRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  compareLabel: { fontSize: 14, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  compareSub: { fontSize: 12, color: '#6a817c', textAlign: 'right', marginTop: 2 },
  note: { fontSize: 13, color: '#56706a', textAlign: 'right', lineHeight: 22 },
});
