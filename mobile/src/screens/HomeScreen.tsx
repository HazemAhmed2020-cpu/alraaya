import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, RefreshControl, ScrollView } from 'react-native';
import { api } from '../api';
import { useAuth } from '../../App';
import { Card, Title, Sub, Badge, Spacer, Loading } from '../components/UI';

export default function HomeScreen({ onGo }: { onGo: (tab: string) => void }) {
  const { activePatientId } = useAuth();
  const [doses, setDoses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load() {
    if (!activePatientId) { setLoading(false); return; }
    try {
      const [d, s, a] = await Promise.all([
        api.getTodayDoses(activePatientId).catch(() => ({ items: [] })),
        api.getDialysis(activePatientId).catch(() => ({ sessions: [] })),
        api.getAlerts(activePatientId).catch(() => ({ alerts: [] })),
      ]);
      setDoses(d.items || []);
      setSessions((s.sessions || []).filter((x: any) => x.status === 'scheduled').slice(0, 3));
      setAlerts((a.alerts || []).slice(0, 2));
    } finally { setLoading(false); setRefreshing(false); }
  }
  useEffect(() => { load(); }, [activePatientId]);

  const pendingDoses = doses.filter(d => d.status === 'pending').length;
  const nextSession = sessions[0];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
      <Title>متابعة اليوم</Title>
      <Sub>كل حاجة مهمة في مكان واحد: الأدوية، الأعراض، الغسيل، والتحاليل.</Sub>
      <Spacer />

      {loading ? <Loading /> : (
        <>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{pendingDoses}</Text>
              <Text style={styles.statLabel}>جرعات لسه</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statNum}>{sessions.length}</Text>
              <Text style={styles.statLabel}>جلسات قادمة</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statNum, { color: alerts.some(a => a.status === 'open') ? '#c0392b' : '#1a7a6a' }]}>{alerts.filter(a => a.status === 'open').length}</Text>
              <Text style={styles.statLabel}>تنبيهات مفتوحة</Text>
            </View>
          </View>

          <Card>
            <Text style={styles.cardTitle}>إجراء سريع</Text>
            <View style={styles.quickGrid}>
              <QuickBtn icon="🩺" label="سجّل الأعراض" onPress={() => onGo('checkin')} color="#e7f3f0" />
              <QuickBtn icon="💊" label="أدويتي" onPress={() => onGo('meds')} color="#eef5ff" />
              <QuickBtn icon="🍽️" label="سجّل وجبة" onPress={() => onGo('food')} color="#fff7ec" />
              <QuickBtn icon="📊" label="التحاليل" onPress={() => onGo('labs')} color="#f6f0fb" />
            </View>
          </Card>

          <Card>
            <Text style={styles.cardTitle}>أدوية اليوم</Text>
            {doses.length === 0 ? <Text style={styles.muted}>مفيش أدوية مجدولة اليوم.</Text> : doses.slice(0, 4).map((d, i) => (
              <View key={i} style={styles.listRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.listTitle}>{d.medication_name}</Text>
                  <Text style={styles.listSub}>{d.dose_label} · {d.time}</Text>
                </View>
                <Badge text={d.status === 'taken' ? 'أخدته' : d.status === 'missed' ? 'فوّته' : d.status === 'snoozed' ? 'أجّلته' : 'لسه'} color={d.status === 'taken' ? 'green' : d.status === 'missed' ? 'red' : d.status === 'snoozed' ? 'orange' : 'gray'} />
              </View>
            ))}
            {doses.length > 4 && <TouchableOpacity onPress={() => onGo('meds')}><Text style={styles.link}>عرض كل الأدوية ←</Text></TouchableOpacity>}
          </Card>

          <Card>
            <Text style={styles.cardTitle}>موعد الغسيل القادم</Text>
            {nextSession ? (
              <View>
                <Text style={styles.listTitle}>{new Date(nextSession.scheduledAt).toLocaleString('ar-EG', { weekday: 'long', dateStyle: 'medium', timeStyle: 'short' })}</Text>
                <Text style={styles.listSub}>{nextSession.location || '—'} {nextSession.notes ? `· ${nextSession.notes}` : ''}</Text>
              </View>
            ) : <Text style={styles.muted}>مفيش جلسات قادمة مسجلة.</Text>}
          </Card>

          {alerts.length > 0 && (
            <Card style={{ borderColor: '#f2d7d7', backgroundColor: '#fffafa' }}>
              <Text style={styles.cardTitle}>آخر تنبيه</Text>
              {alerts.map((a: any) => (
                <View key={a.id} style={{ marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Badge text={a.triage} color={a.triage === 'عاجل' ? 'red' : a.triage === 'متابعة قريبة' ? 'orange' : 'green'} />
                    <Text style={styles.listSub}>{new Date(a.createdAt).toLocaleString('ar-EG')}</Text>
                  </View>
                  <Text style={[styles.listSub, { marginTop: 6, lineHeight: 22 }]}>{a.message}</Text>
                </View>
              ))}
            </Card>
          )}
        </>
      )}
    </ScrollView>
  );
}

function QuickBtn({ icon, label, onPress, color }: { icon: string; label: string; onPress: () => void; color: string }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.quickBtn, { backgroundColor: color }]}>
      <Text style={styles.quickIcon}>{icon}</Text>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  statsRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 14 },
  statBox: { flex: 1, backgroundColor: '#fff', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#e1ebe8', alignItems: 'center' },
  statNum: { fontSize: 26, fontWeight: '800', color: '#1a7a6a' },
  statLabel: { fontSize: 12, color: '#6a817c', marginTop: 4, textAlign: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 10 },
  quickGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
  quickBtn: { width: '48%', paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
  quickIcon: { fontSize: 26, marginBottom: 6 },
  quickLabel: { fontSize: 14, fontWeight: '700', color: '#24423c' },
  listRow: { flexDirection: 'row-reverse', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f0f4f3' },
  listTitle: { fontSize: 15, fontWeight: '700', color: '#16302a', textAlign: 'right' },
  listSub: { fontSize: 13, color: '#6a817c', textAlign: 'right', marginTop: 2 },
  muted: { color: '#6a817c', textAlign: 'right' },
  link: { color: '#1a7a6a', fontWeight: '700', marginTop: 10, textAlign: 'right' },
});
