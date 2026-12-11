import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, Linking, RefreshControl, ScrollView, TouchableOpacity } from 'react-native';
import { api } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Badge, Spacer, Loading } from '../components/UI';

export default function CaregiverScreen() {
  const { activePatientId, activePatientName, links } = useAuth();
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    try {
      const res = await api.getAlerts();
      setAlerts(res.alerts || []);
    } catch (e: any) {
      // ignore
    } finally { setLoading(false); setRefreshing(false); }
  }
  useEffect(() => { load(); }, [activePatientId]);

  async function ack(id: string, action: 'seen' | 'called') {
    try {
      await api.ackAlert(id, action, action === 'seen' ? 'المرافق شاهد التنبيه' : 'المرافق اتصل بالمريض');
      if (action === 'called') {
        // Find patient phone
        const alert = alerts.find(a => a.id === id);
        const phone = alert?.patient?.phone;
        if (phone) {
          Linking.openURL(`tel:${phone}`).catch(() => {});
        } else {
          Alert.alert('تم', 'تم تسجيل إنك اتصلت. رقم المريض غير متاح.');
        }
      }
      load();
    } catch (e: any) {
      Alert.alert('خطأ', e.message);
    }
  }

  const openAlerts = alerts.filter(a => a.status === 'open' || a.status === 'escalated');

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <Title>تنبيهات المريض</Title>
      <Sub>{activePatientName ? `متابعة: ${activePatientName}` : 'لا يوجد مريض مرتبط حاليًا.'}</Sub>
      <Spacer />

      {links.length === 0 && (
        <Card style={{ backgroundColor: '#fffaf0', borderColor: '#f0d9a8' }}>
          <Text style={styles.note}>مفيش ربط بمريض. من شاشة "حسابي" اقبل كود الدعوة اللي بعته المريض.</Text>
        </Card>
      )}

      <Card>
        <Text style={styles.sectionTitle}>تنبيهات مفتوحة ({openAlerts.length})</Text>
        {loading ? <Loading /> : openAlerts.length === 0 ? <Text style={styles.muted}>لا توجد تنبيهات مفتوحة الآن.</Text> : openAlerts.map((a) => (
          <View key={a.id} style={styles.alertCard}>
            <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Badge text={a.triage} color={a.triage === 'عاجل' ? 'red' : a.triage === 'متابعة قريبة' ? 'orange' : 'green'} />
              <Badge text={a.status === 'escalated' ? 'مُصعّد' : 'مفتوح'} color={a.status === 'escalated' ? 'orange' : 'red'} />
            </View>
            <Text style={styles.alertPatient}>{a.patient?.name || 'مريض'}</Text>
            <Text style={styles.alertMsg}>{a.message}</Text>
            {a.checkin?.reason ? <Text style={styles.alertReason}>السبب: {a.checkin.reason}</Text> : null}
            <Text style={styles.alertTime}>{new Date(a.createdAt).toLocaleString('ar-EG')}</Text>
            <View style={styles.actions}>
              <TouchableOpacity style={[styles.actionBtn, styles.seenBtn]} onPress={() => ack(a.id, 'seen')}>
                <Text style={styles.seenText}>👁️ شفته</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.callBtn]} onPress={() => ack(a.id, 'called')}>
                <Text style={styles.callText}>📞 اتصل</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={styles.sectionTitle}>السجل</Text>
        {alerts.filter(a => a.status === 'acknowledged' || a.status === 'closed').length === 0 ? <Text style={styles.muted}>لا يوجد سجل بعد.</Text> :
          alerts.filter(a => a.status === 'acknowledged' || a.status === 'closed').slice(0, 10).map(a => (
            <View key={a.id} style={styles.historyRow}>
              <Badge text={a.ackAction === 'called' ? 'تم اتصال' : a.ackAction === 'seen' ? 'تم الاطلاع' : a.status} color={a.ackAction === 'called' ? 'blue' : 'green'} />
              <View style={{ flex: 1 }}>
                <Text style={styles.alertPatient}>{a.patient?.name || 'مريض'} · {a.triage}</Text>
                <Text style={styles.alertTime}>{new Date(a.createdAt).toLocaleString('ar-EG')}</Text>
              </View>
            </View>
          ))
        }
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 10 },
  muted: { color: '#6a817c', textAlign: 'right' },
  note: { color: '#7a5a2a', textAlign: 'right', lineHeight: 22 },
  alertCard: { padding: 14, backgroundColor: '#fff8f8', borderRadius: 14, borderWidth: 1, borderColor: '#f2d7d7', marginBottom: 12 },
  alertPatient: { fontSize: 16, fontWeight: '800', color: '#16302a', textAlign: 'right' },
  alertMsg: { fontSize: 14, color: '#5a3a3a', textAlign: 'right', marginTop: 6, lineHeight: 22 },
  alertReason: { fontSize: 13, color: '#7a4a4a', textAlign: 'right', marginTop: 6 },
  alertTime: { fontSize: 12, color: '#7a8a86', textAlign: 'right', marginTop: 6 },
  actions: { flexDirection: 'row-reverse', gap: 10, marginTop: 14 },
  actionBtn: { flex: 1, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  seenBtn: { backgroundColor: '#e9f7f1', borderWidth: 1, borderColor: '#cfe8db' },
  callBtn: { backgroundColor: '#1a7a6a' },
  seenText: { color: '#1f7f59', fontWeight: '800', fontSize: 15 },
  callText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  historyRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
});
