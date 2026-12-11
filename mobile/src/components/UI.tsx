import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, TextInput, ScrollView, ActivityIndicator, ViewStyle } from 'react-native';

export function Screen({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  if (scroll) return <ScrollView style={styles.screen} contentContainerStyle={styles.screenContent}>{children}</ScrollView>;
  return <View style={[styles.screen, styles.screenContent]}>{children}</View>;
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Title({ children }: { children: React.ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}
export function Sub({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sub}>{children}</Text>;
}
export function Label({ children }: { children: React.ReactNode }) {
  return <Text style={styles.label}>{children}</Text>;
}

export function Btn({ title, onPress, tone = 'primary', disabled, style }: { title: string; onPress: () => void; tone?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; style?: ViewStyle }) {
  return (
    <TouchableOpacity onPress={onPress} disabled={disabled} style={[styles.btn, tone === 'primary' && styles.btnPrimary, tone === 'secondary' && styles.btnSecondary, tone === 'danger' && styles.btnDanger, tone === 'ghost' && styles.btnGhost, disabled && { opacity: 0.5 }, style]}>
      <Text style={[styles.btnText, tone === 'primary' && styles.btnTextPrimary, tone === 'danger' && styles.btnTextDanger, tone === 'ghost' && styles.btnTextGhost]}>{title}</Text>
    </TouchableOpacity>
  );
}

export function Input(props: any) {
  return <TextInput {...props} style={[styles.input, props.style]} placeholderTextColor="#8aa39b" />;
}

export function Badge({ text, color }: { text: string; color?: 'red' | 'orange' | 'green' | 'gray' | 'blue' }) {
  const bg = color === 'red' ? '#fdebec' : color === 'orange' ? '#fff3e6' : color === 'green' ? '#e9f7f1' : color === 'blue' ? '#eef5ff' : '#f2f4f4';
  const fg = color === 'red' ? '#c0392b' : color === 'orange' ? '#c96a12' : color === 'green' ? '#1f7f59' : color === 'blue' ? '#2d6cdf' : '#667572';
  return <View style={[styles.badge, { backgroundColor: bg }]}><Text style={[styles.badgeText, { color: fg }]}>{text}</Text></View>;
}

export function Empty({ text }: { text: string }) {
  return <View style={styles.empty}><Text style={styles.emptyText}>{text}</Text></View>;
}

export function Loading() {
  return <View style={{ padding: 24, alignItems: 'center' }}><ActivityIndicator color="#1a7a6a" /></View>;
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Spacer({ h = 12 }: { h?: number }) { return <View style={{ height: h }} />; }

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f6f8f7' },
  screenContent: { padding: 16, paddingBottom: 40 },
  card: { backgroundColor: '#fff', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#e1ebe8', marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '800', color: '#16302a', textAlign: 'right', marginBottom: 6 },
  sub: { fontSize: 14, color: '#5f7a72', textAlign: 'right', lineHeight: 22 },
  label: { fontSize: 13, color: '#45615a', fontWeight: '700', marginBottom: 6, textAlign: 'right' },
  btn: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#d7e6e2', backgroundColor: '#fff', alignItems: 'center', marginVertical: 4 },
  btnPrimary: { backgroundColor: '#1a7a6a', borderColor: '#1a7a6a' },
  btnSecondary: { backgroundColor: '#f3f8f7', borderColor: '#d7e6e2' },
  btnDanger: { backgroundColor: '#fff5f5', borderColor: '#f2d7d7' },
  btnGhost: { backgroundColor: 'transparent', borderColor: 'transparent' },
  btnText: { fontSize: 15, fontWeight: '700', color: '#24423c' },
  btnTextPrimary: { color: '#fff' },
  btnTextDanger: { color: '#c0392b' },
  btnTextGhost: { color: '#1a7a6a' },
  input: { backgroundColor: '#fbfdfc', borderWidth: 1, borderColor: '#d2e2dd', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: '#16302a', textAlign: 'right', marginBottom: 10 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '800' },
  empty: { padding: 24, alignItems: 'center' },
  emptyText: { color: '#6e8580', fontSize: 14, textAlign: 'center' },
  row: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
});
