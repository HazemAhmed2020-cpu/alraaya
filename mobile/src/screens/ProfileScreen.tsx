import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, TouchableOpacity } from 'react-native';
import { api, getBaseUrl, setBaseUrl, getBaseUrlSync } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Btn, Input, Label, Badge, Spacer, Loading } from '../components/UI';

export default function ProfileScreen() {
  const { user, logout, refreshLinks, links, activePatientId } = useAuth();
  const [inviteCode, setInviteCode] = useState('');
  const [acceptCode, setAcceptCode] = useState('');
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [baseUrlVal, setBaseUrlVal] = useState(getBaseUrlSync());
  const [newSessionDate, setNewSessionDate] = useState('');
  const [newSessionLoc, setNewSessionLoc] = useState('مستشفى العريش العام');

  async function load() {
    if (!activePatientId) return;
    try {
      const d = await api.getDialysis(activePatientId);
      setSessions(d.sessions || []);
    } catch {}
  }
  useEffect(() => { load(); refreshLinks(); }, [activePatientId]);

  async function createInvite() {
    setLoading(true);
    try {
      const res = await api.createInvite();
      setInviteCode(res.invite_code);
      await refreshLinks();
    } catch (e: any) { Alert.alert('خطأ', e.message); }
    finally { setLoading(false); }
  }

  async function acceptInvite() {
    if (!acceptCode.trim()) return;
    setLoading(true);
    try {
      await api.acceptInvite(acceptCode.trim());
      setAcceptCode('');
      await refreshLinks();
      Alert.alert('تم', 'تم ربط المريض بنجاح.');
    } catch (e: any) { Alert.alert('خطأ', e.message); }
    finally { setLoading(false); }
  }

  async function revoke(linkId: string) {
    Alert.alert('سحب الصلاحية', 'هل أنت متأكد؟ المرافق هيفقد الوصول فورًا.', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'سحب', style: 'destructive', onPress: async () => {
        try { await api.revokeLink(linkId); await refreshLinks(); load(); } catch (e: any) { Alert.alert('خطأ', e.message); }
      }}
    ]);
  }

  async function addSession() {
    if (!activePatientId || !newSessionDate) { Alert.alert('مطلوب', 'أدخل تاريخ/وقت الجلسة (YYYY-MM-DDTHH:MM)'); return; }
    try {
      await api.createDialysis({ patient_id: activePatientId, scheduled_at: new Date(newSessionDate).toISOString(), location: newSessionLoc, notes: '' });
      setNewSessionDate('');
      load();
      Alert.alert('تم', 'تمت إضافة موعد الغسيل.');
    } catch (e: any) { Alert.alert('خطأ', e.message); }
  }

  async function saveBaseUrl() {
    await setBaseUrl(baseUrlVal);
    Alert.alert('تم', 'تم حفظ عنوان الـ API. أعد فتح التطبيق إذا لزم.');
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Title>الحساب</Title>
      <Sub>{user?.name} · {user?.role === 'patient' ? 'مريض' : 'مرافق'} · {user?.phone}</Sub>
      <Spacer />

      {user?.role === 'patient' && (
        <Card>
          <Text style={styles.sectionTitle}>المرافقون</Text>
          <Sub>أنشئ كود دعوة وشاركه مع المرافق. يمكنك سحب الصلاحية في أي وقت.</Sub>
          <Spacer h={8} />
          <Btn title="إنشاء كود دعوة" onPress={createInvite} tone="secondary" disabled={loading} />
          {inviteCode ? (
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>كود الدعوة</Text>
              <Text style={styles.codeValue}>{inviteCode}</Text>
              <Text style={styles.codeHint}>شاركه مع المرافق ليقبله من حسابه.</Text>
            </View>
          ) : null}
          <Spacer h={8} />
          {links.length === 0 ? <Text style={styles.muted}>لا يوجد مرافقون مرتبطون.</Text> : links.map((l: any) => (
            <View key={l.id} style={styles.linkRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkName}>{l.caregiver?.name || 'مرافق'}</Text>
                <Text style={styles.linkSub}>{l.caregiver?.phone || ''} · {l.status === 'active' ? 'نشط' : l.status}</Text>
              </View>
              {l.status === 'active' && (
                <TouchableOpacity onPress={() => revoke(l.id)}><Text style={{ color: '#c0392b', fontWeight: '700' }}>سحب الصلاحية</Text></TouchableOpacity>
              )}
            </View>
          ))}
        </Card>
      )}

      {user?.role === 'caregiver' && (
        <Card>
          <Text style={styles.sectionTitle}>ربط بمريض</Text>
          <Sub>أدخل كود الدعوة الذي أرسله لك المريض.</Sub>
          <Spacer h={8} />
          <Label>كود الدعوة</Label>
          <Input value={acceptCode} onChangeText={setAcceptCode} placeholder="مثال: A7K2Q9" autoCapitalize="characters" />
          <Btn title="قبول الدعوة" onPress={acceptInvite} disabled={loading} />
          <Spacer h={8} />
          {links.length === 0 ? <Text style={styles.muted}>لا يوجد مرضى مرتبطون.</Text> : links.map((l: any) => (
            <View key={l.id} style={styles.linkRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.linkName}>{l.patient?.name || 'مريض'}</Text>
                <Text style={styles.linkSub}>{l.patient?.phone || ''}</Text>
              </View>
              <Badge text="مرتبط" color="green" />
            </View>
          ))}
        </Card>
      )}

      <Card>
        <Text style={styles.sectionTitle}>مواعيد الغسيل</Text>
        <Sub>سجّل مواعيد جلسات الغسيل. (التذكير يُعرض في قائمة المواعيد القادمة).</Sub>
        <Spacer h={8} />
        {sessions.length === 0 ? <Text style={styles.muted}>لا توجد مواعيد مسجلة.</Text> : sessions.map((s: any) => (
          <View key={s.id} style={styles.sessionRow}>
            <Badge text={s.status === 'scheduled' ? 'مجدول' : s.status === 'done' ? 'تم' : s.status} color={s.status === 'scheduled' ? 'blue' : s.status === 'done' ? 'green' : 'gray'} />
            <View style={{ flex: 1 }}>
              <Text style={styles.linkName}>{new Date(s.scheduledAt).toLocaleString('ar-EG', { weekday: 'long', dateStyle: 'medium', timeStyle: 'short' })}</Text>
              <Text style={styles.linkSub}>{s.location}{s.notes ? ` · ${s.notes}` : ''}</Text>
            </View>
          </View>
        ))}
        <Spacer h={10} />
        <Label>إضافة موعد جديد (YYYY-MM-DDTHH:MM)</Label>
        <Input value={newSessionDate} onChangeText={setNewSessionDate} placeholder="2026-12-15T09:00" autoCapitalize="none" />
        <Label>المكان</Label>
        <Input value={newSessionLoc} onChangeText={setNewSessionLoc} placeholder="مستشفى العريش العام" />
        <Btn title="إضافة موعد" tone="secondary" onPress={addSession} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>إعدادات الاتصال</Text>
        <Label>عنوان API</Label>
        <Input value={baseUrlVal} onChangeText={setBaseUrlVal} autoCapitalize="none" placeholder="http://localhost:4000/api" />
        <Btn title="حفظ" tone="secondary" onPress={saveBaseUrl} />
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>مهم</Text>
        <Text style={styles.note}>Renal Compass أداة متابعة فقط. لا يشخص ولا يصف علاجًا ولا يغير الجرعات. في الطوارئ اتصل بالطبيب/الإسعاف.</Text>
      </Card>

      <Btn title="تسجيل الخروج" tone="danger" onPress={logout} />
      <Spacer h={30} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 6 },
  muted: { color: '#6a817c', textAlign: 'right' },
  codeBox: { marginTop: 12, padding: 16, backgroundColor: '#f3f9f7', borderRadius: 12, alignItems: 'center' },
  codeLabel: { color: '#56706a', fontSize: 13, marginBottom: 6 },
  codeValue: { fontSize: 32, fontWeight: '800', color: '#1a7a6a', letterSpacing: 4 },
  codeHint: { color: '#6a817c', fontSize: 12, marginTop: 6 },
  linkRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  linkName: { fontSize: 15, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  linkSub: { fontSize: 12, color: '#6a817c', textAlign: 'right', marginTop: 2 },
  sessionRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  note: { fontSize: 13, color: '#56706a', textAlign: 'right', lineHeight: 22 },
});
