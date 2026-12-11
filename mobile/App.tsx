import React, { useEffect, useMemo, useState, createContext, useContext } from 'react';
import { SafeAreaView, StatusBar, View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Platform } from 'react-native';
import { loadSession, setSession, clearSession, api, getBaseUrl, setBaseUrl } from './src/api';
import type { User } from './src/types';
import LoginScreen from './src/screens/LoginScreen';
import ConsentScreen from './src/screens/ConsentScreen';
import HomeScreen from './src/screens/HomeScreen';
import MedicationsScreen from './src/screens/MedicationsScreen';
import CheckinScreen from './src/screens/CheckinScreen';
import FoodScreen from './src/screens/FoodScreen';
import LabsScreen from './src/screens/LabsScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import CaregiverScreen from './src/screens/CaregiverScreen';

type TabKey = 'home' | 'meds' | 'checkin' | 'food' | 'labs' | 'profile' | 'alerts';

interface AuthCtx {
  user: User | null;
  activePatientId: string | null;
  activePatientName: string | null;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  refreshLinks: () => Promise<void>;
  links: any[];
}

const Ctx = createContext<AuthCtx>(null as any);
export function useAuth() { return useContext(Ctx); }

const TABS_PATIENT: { key: TabKey; label: string; icon: string }[] = [
  { key: 'home', label: 'الرئيسية', icon: '🏠' },
  { key: 'meds', label: 'الأدوية', icon: '💊' },
  { key: 'checkin', label: 'الأعراض', icon: '🩺' },
  { key: 'food', label: 'الأكل', icon: '🍽️' },
  { key: 'labs', label: 'التحاليل', icon: '📊' },
  { key: 'profile', label: 'حسابي', icon: '👤' },
];

const TABS_CAREGIVER: { key: TabKey; label: string; icon: string }[] = [
  { key: 'alerts', label: 'التنبيهات', icon: '🔔' },
  { key: 'checkin', label: 'Check-in', icon: '🩺' },
  { key: 'meds', label: 'الأدوية', icon: '💊' },
  { key: 'labs', label: 'التحاليل', icon: '📊' },
  { key: 'profile', label: 'حسابي', icon: '👤' },
];

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUserState] = useState<User | null>(null);
  const [consented, setConsented] = useState(false);
  const [tab, setTab] = useState<TabKey>('home');
  const [links, setLinks] = useState<any[]>([]);
  const [baseUrl, setBaseUrlState] = useState(
    Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/api` : 'http://localhost:4000/api'
  );

  useEffect(() => {
    (async () => {
      const s = await loadSession();
      const defaultBase = Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/api` : 'http://localhost:4000/api';
      setBaseUrlState(s.baseUrl || defaultBase);
      if (s.user && s.token) {
        setUserState(s.user);
        setTab(s.user.role === 'caregiver' ? 'alerts' : 'home');
        try {
          const me = await api.me();
          setLinks(me.links || []);
          // consent is stored locally in profile screen; keep as true once logged in before
          setConsented(true);
        } catch {
          // token might be stale
        }
      }
      setBooting(false);
    })();
  }, []);

  async function refreshLinks() {
    try {
      const me = await api.me();
      setLinks(me.links || []);
    } catch {}
  }

  async function handleLogin(u: User, token: string) {
    await setSession(token, u);
    setUserState(u);
    setConsented(false);
    setTab(u.role === 'caregiver' ? 'alerts' : 'home');
    try { const me = await api.me(); setLinks(me.links || []); } catch {}
  }

  async function logout() {
    await clearSession();
    setUserState(null);
    setConsented(false);
    setLinks([]);
    setTab('home');
  }

  const activePatientId = useMemo(() => {
    if (!user) return null;
    if (user.role === 'patient') return user.id;
    // caregiver: pick first active linked patient
    const active = links.find((l: any) => l.status === 'active' && l.patient?.id);
    return active?.patient?.id || null;
  }, [user, links]);

  const activePatientName = useMemo(() => {
    if (!user) return null;
    if (user.role === 'patient') return user.name;
    const active = links.find((l: any) => l.status === 'active' && l.patient?.id);
    return active?.patient?.name || null;
  }, [user, links]);

  const ctx: AuthCtx = { user, activePatientId, activePatientName, setUser: setUserState, logout, refreshLinks, links };

  if (booting) {
    return (
      <SafeAreaView style={styles.boot}>
        <ActivityIndicator size="large" color="#1a7a6a" />
        <Text style={styles.bootText}>Renal Compass</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />
        <LoginScreen onLogin={handleLogin} baseUrl={baseUrl} onBaseUrlChange={async (u) => { await setBaseUrl(u); setBaseUrlState(u); }} />
      </SafeAreaView>
    );
  }

  if (!consented) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />
        <ConsentScreen onAccept={() => setConsented(true)} onDecline={logout} />
      </SafeAreaView>
    );
  }

  const tabs = user.role === 'caregiver' ? TABS_CAREGIVER : TABS_PATIENT;

  return (
    <Ctx.Provider value={ctx}>
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Renal Compass</Text>
            <Text style={styles.headerSub}>
              {user.role === 'patient' ? `مرحبًا ${user.name}` : `مرافق: ${user.name}${activePatientName ? ` · المريض: ${activePatientName}` : ''}`}
            </Text>
          </View>
          <View style={styles.rolePill}>
            <Text style={styles.rolePillText}>{user.role === 'patient' ? 'مريض' : 'مرافق'}</Text>
          </View>
        </View>

        <View style={styles.content}>
          {tab === 'home' && user.role === 'patient' && <HomeScreen onGo={(t) => setTab(t as TabKey)} />}
          {tab === 'alerts' && user.role === 'caregiver' && <CaregiverScreen />}
          {tab === 'meds' && <MedicationsScreen />}
          {tab === 'checkin' && <CheckinScreen />}
          {tab === 'food' && <FoodScreen />}
          {tab === 'labs' && <LabsScreen />}
          {tab === 'profile' && <ProfileScreen />}
          {tab === 'home' && user.role === 'caregiver' && <CaregiverScreen />}
        </View>

        <View style={styles.tabBar}>
          {tabs.map(t => {
            const active = tab === t.key;
            return (
              <TouchableOpacity key={t.key} style={[styles.tabItem, active && styles.tabItemActive]} onPress={() => setTab(t.key)}>
                <Text style={[styles.tabIcon, active && styles.tabIconActive]}>{t.icon}</Text>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SafeAreaView>
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#f6f8f7' },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f6f8f7' },
  bootText: { marginTop: 12, fontSize: 22, fontWeight: '700', color: '#1a7a6a' },
  header: {
    paddingHorizontal: 18, paddingTop: Platform.OS === 'web' ? 16 : 8, paddingBottom: 12,
    backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#e3ece9',
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
  },
  headerTitle: { fontSize: 22, fontWeight: '800', color: '#134e45' },
  headerSub: { fontSize: 13, color: '#5f7a72', marginTop: 2 },
  rolePill: { backgroundColor: '#e7f3f0', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  rolePillText: { color: '#1a7a6a', fontWeight: '700', fontSize: 13 },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row', backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#dfeae7',
    paddingBottom: Platform.OS === 'web' ? 8 : 2, paddingTop: 6, paddingHorizontal: 4,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 10, marginHorizontal: 2 },
  tabItemActive: { backgroundColor: '#eef8f6' },
  tabIcon: { fontSize: 18, marginBottom: 2 },
  tabIconActive: {},
  tabLabel: { fontSize: 11, color: '#6a817c', fontWeight: '600' },
  tabLabelActive: { color: '#1a7a6a', fontWeight: '800' },
});
