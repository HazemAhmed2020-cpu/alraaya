import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ScrollView } from 'react-native';
import { api } from '../api';
import type { User } from '../types';
import { Screen, Card, Title, Sub, Label, Input, Btn, Spacer } from '../components/UI';

export default function LoginScreen({ onLogin, baseUrl, onBaseUrlChange }: {
  onLogin: (user: User, token: string) => void;
  baseUrl: string;
  onBaseUrlChange: (url: string) => Promise<void>;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'patient' | 'caregiver'>('patient');
  const [loading, setLoading] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const [url, setUrl] = useState(baseUrl);

  async function submit() {
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await api.login(phone.trim(), password);
        onLogin(res.user as any, res.token);
      } else {
        if (!name.trim()) { Alert.alert('مطلوب', 'اكتب الاسم'); return; }
        const res = await api.register({ name: name.trim(), phone: phone.trim(), password, role, language: 'ar' });
        onLogin(res.user as any, res.token);
      }
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'حصلت مشكلة');
    } finally {
      setLoading(false);
    }
  }

  async function demoLogin(p: string, pw: string) {
    setPhone(p); setPassword(pw);
    setLoading(true);
    try {
      const res = await api.login(p, pw);
      onLogin(res.user as any, res.token);
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'حصلت مشكلة');
    } finally { setLoading(false); }
  }

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#f6f8f7' }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <View style={{ alignItems: 'center', marginTop: 28, marginBottom: 18 }}>
        <View style={styles.mark}><Text style={styles.markText}>R</Text></View>
        <Text style={styles.brand}>Renal Compass</Text>
        <Text style={styles.brandSub}>متابعة يومية لمريض الغسيل الكلوي</Text>
      </View>

      <Card>
        <View style={styles.toggleRow}>
          <TouchableOpacity style={[styles.toggleBtn, mode === 'login' && styles.toggleActive]} onPress={() => setMode('login')}>
            <Text style={[styles.toggleText, mode === 'login' && styles.toggleTextActive]}>دخول</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.toggleBtn, mode === 'register' && styles.toggleActive]} onPress={() => setMode('register')}>
            <Text style={[styles.toggleText, mode === 'register' && styles.toggleTextActive]}>حساب جديد</Text>
          </TouchableOpacity>
        </View>

        {mode === 'register' && (
          <>
            <Label>الاسم</Label>
            <Input value={name} onChangeText={setName} placeholder="مثال: عم محمد" />
            <Label>أنا...</Label>
            <View style={styles.roleRow}>
              <TouchableOpacity style={[styles.roleBtn, role === 'patient' && styles.roleActive]} onPress={() => setRole('patient')}>
                <Text style={[styles.roleText, role === 'patient' && styles.roleTextActive]}>مريض</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.roleBtn, role === 'caregiver' && styles.roleActive]} onPress={() => setRole('caregiver')}>
                <Text style={[styles.roleText, role === 'caregiver' && styles.roleTextActive]}>مرافق</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        <Label>رقم الهاتف</Label>
        <Input value={phone} onChangeText={setPhone} placeholder="01xxxxxxxxx" keyboardType="phone-pad" />
        <Label>كلمة المرور</Label>
        <Input value={password} onChangeText={setPassword} placeholder="••••••" secureTextEntry />
        <Spacer h={6} />
        <Btn title={loading ? '...' : (mode === 'login' ? 'دخول' : 'إنشاء حساب')} onPress={submit} disabled={loading} />
      </Card>

      <Card>
        <Text style={styles.demoTitle}>دخول تجريبي سريع</Text>
        <Sub>للعرض والتجربة بدون تسجيل جديد</Sub>
        <Spacer h={8} />
        <Btn title="دخول كمريض (عم محمد)" tone="secondary" onPress={() => demoLogin('01000000001', 'demo1234')} disabled={loading} />
        <Btn title="دخول كمرافق (منى)" tone="secondary" onPress={() => demoLogin('01000000002', 'demo1234')} disabled={loading} />
      </Card>

      <TouchableOpacity onPress={() => setShowUrl(!showUrl)} style={{ padding: 10, alignItems: 'center' }}>
        <Text style={{ color: '#6a817c', fontSize: 13 }}>إعدادات الاتصال (API)</Text>
      </TouchableOpacity>
      {showUrl && (
        <Card>
          <Label>عنوان الـ API</Label>
          <Input value={url} onChangeText={setUrl} placeholder="http://localhost:4000/api" autoCapitalize="none" />
          <Btn title="حفظ العنوان" tone="secondary" onPress={async () => { await onBaseUrlChange(url); Alert.alert('تم', 'تم حفظ عنوان الـ API'); }} />
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  mark: { width: 72, height: 72, borderRadius: 20, backgroundColor: '#1a7a6a', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  markText: { color: '#fff', fontSize: 34, fontWeight: '800' },
  brand: { fontSize: 32, fontWeight: '800', color: '#134e45' },
  brandSub: { fontSize: 14, color: '#5f7a72', marginTop: 4 },
  toggleRow: { flexDirection: 'row-reverse', backgroundColor: '#f0f5f3', borderRadius: 12, padding: 4, marginBottom: 14 },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  toggleActive: { backgroundColor: '#fff' },
  toggleText: { color: '#6a817c', fontWeight: '700' },
  toggleTextActive: { color: '#1a7a6a' },
  roleRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 10 },
  roleBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#d7e6e2', backgroundColor: '#fff', alignItems: 'center' },
  roleActive: { backgroundColor: '#e7f3f0', borderColor: '#1a7a6a' },
  roleText: { color: '#56706a', fontWeight: '700' },
  roleTextActive: { color: '#1a7a6a' },
  demoTitle: { fontSize: 16, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 4 },
});
