import React, { useEffect, useState } from 'react';
import { View, Text, Alert, TouchableOpacity, StyleSheet, RefreshControl, ScrollView } from 'react-native';
import { api } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Btn, Input, Label, Badge, Spacer, Loading, Empty } from '../components/UI';

export default function MedicationsScreen() {
  const { activePatientId, user } = useAuth();
  const [meds, setMeds] = useState<any[]>([]);
  const [today, setToday] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [doseLabel, setDoseLabel] = useState('');
  const [times, setTimes] = useState('08:00, 20:00');
  const [notes, setNotes] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!activePatientId) { setLoading(false); return; }
    try {
      const [m, t] = await Promise.all([
        api.getMeds(activePatientId),
        api.getTodayDoses(activePatientId),
      ]);
      setMeds(m.medications || []);
      setToday(t.items || []);
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    } finally { setLoading(false); setRefreshing(false); }
  }
  useEffect(() => { load(); }, [activePatientId]);

  async function addMed() {
    if (!activePatientId) return;
    if (!name.trim()) { Alert.alert('مطلوب', 'اكتب اسم الدواء'); return; }
    const timesArr = times.split(',').map(s => s.trim()).filter(Boolean);
    try {
      await api.createMed({ patient_id: activePatientId, name: name.trim(), dose_label: doseLabel.trim(), times: timesArr, notes: notes.trim() });
      setName(''); setDoseLabel(''); setTimes('08:00, 20:00'); setNotes(''); setShowAdd(false);
      load();
    } catch (e: any) { Alert.alert('خطأ', e.message); }
  }

  async function logDose(item: any, status: 'taken' | 'missed' | 'snoozed') {
    try {
      await api.logDose({ medication_id: item.medication_id, scheduled_at: item.scheduled_at, status, patient_id: activePatientId });
      load();
    } catch (e: any) { Alert.alert('خطأ', e.message); }
  }

  async function deleteMed(id: string) {
    Alert.alert('تأكيد', 'هل تريد حذف هذا الدواء؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'حذف', style: 'destructive', onPress: async () => {
        try { await api.deleteMed(id); load(); } catch (e: any) { Alert.alert('خطأ', e.message); }
      }}
    ]);
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <Title>الأدوية</Title>
      <Sub>سجّل أدويتك والتزم بالمواعيد. التذكير لا يغيّر الجرعة.</Sub>
      <Spacer />

      <Card>
        <Text style={styles.sectionTitle}>جرعات اليوم</Text>
        {loading ? <Loading /> : today.length === 0 ? <Text style={styles.muted}>مفيش جرعات مجدولة اليوم.</Text> : today.map((item, idx) => (
          <View key={idx} style={styles.doseRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.medName}>{item.medication_name}</Text>
              <Text style={styles.medSub}>{item.dose_label} · الساعة {item.time}</Text>
            </View>
            <View style={{ alignItems: 'flex-start' }}>
              <Badge text={item.status === 'taken' ? 'أخدته' : item.status === 'missed' ? 'فوّته' : item.status === 'snoozed' ? 'أجّلته' : 'لسه'} color={item.status === 'taken' ? 'green' : item.status === 'missed' ? 'red' : item.status === 'snoozed' ? 'orange' : 'gray'} />
            </View>
            <View style={styles.actionsRow}>
              <ActionBtn label="أخدته" onPress={() => logDose(item, 'taken')} tone="green" />
              <ActionBtn label="فوّته" onPress={() => logDose(item, 'missed')} tone="red" />
              <ActionBtn label="أجّله" onPress={() => logDose(item, 'snoozed')} tone="orange" />
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={styles.sectionTitle}>قائمة الأدوية</Text>
          <TouchableOpacity onPress={() => setShowAdd(!showAdd)}><Text style={{ color: '#1a7a6a', fontWeight: '800' }}>{showAdd ? 'إغلاق' : '+ إضافة'}</Text></TouchableOpacity>
        </View>

        {showAdd && (
          <View style={{ marginBottom: 12, padding: 12, backgroundColor: '#f7fbfa', borderRadius: 12 }}>
            <Label>اسم الدواء</Label>
            <Input value={name} onChangeText={setName} placeholder="مثال: فوروسيميد" />
            <Label>الوصف (مش جرعة محسوبة)</Label>
            <Input value={doseLabel} onChangeText={setDoseLabel} placeholder="مثال: حبة واحدة" />
            <Label>المواعيد (HH:MM مفصولة بفاصلة)</Label>
            <Input value={times} onChangeText={setTimes} placeholder="08:00, 20:00" autoCapitalize="none" />
            <Label>ملاحظات</Label>
            <Input value={notes} onChangeText={setNotes} placeholder="بعد الأكل" />
            <Btn title="حفظ الدواء" onPress={addMed} />
          </View>
        )}

        {meds.length === 0 ? <Text style={styles.muted}>مفيش أدوية مضافة.</Text> : meds.map((m) => (
          <View key={m.id} style={styles.medRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.medName}>{m.name}</Text>
              <Text style={styles.medSub}>{m.doseLabel} · {(m.times || []).join('، ')} {m.notes ? `· ${m.notes}` : ''}</Text>
            </View>
            <TouchableOpacity onPress={() => deleteMed(m.id)}><Text style={{ color: '#c0392b', fontWeight: '700' }}>حذف</Text></TouchableOpacity>
          </View>
        ))}
      </Card>

      <Card style={{ backgroundColor: '#f7fbfa' }}>
        <Text style={styles.note}>ملاحظة: زر "أجّله" يسجّل تأجيل التذكير فقط ولا يغيّر الجرعة ولا يضيف جرعة جديدة.</Text>
      </Card>
    </ScrollView>
  );
}

function ActionBtn({ label, onPress, tone }: { label: string; onPress: () => void; tone: 'green' | 'red' | 'orange' }) {
  const bg = tone === 'green' ? '#e9f7f1' : tone === 'red' ? '#fdebec' : '#fff3e6';
  const fg = tone === 'green' ? '#1f7f59' : tone === 'red' ? '#c0392b' : '#c96a12';
  return (
    <TouchableOpacity onPress={onPress} style={{ backgroundColor: bg, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, marginLeft: 6, marginTop: 6 }}>
      <Text style={{ color: fg, fontWeight: '800', fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 10 },
  doseRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  actionsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', marginTop: 6 },
  medRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  medName: { fontSize: 15, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  medSub: { fontSize: 13, color: '#6a817c', textAlign: 'right', marginTop: 3 },
  muted: { color: '#6a817c', textAlign: 'right' },
  note: { fontSize: 13, color: '#56706a', textAlign: 'right', lineHeight: 22 },
});
