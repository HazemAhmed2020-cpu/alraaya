import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen, Card, Btn, Spacer } from '../components/UI';

export default function ConsentScreen({ onAccept, onDecline }: { onAccept: () => void; onDecline: () => void }) {
  return (
    <Screen>
      <View style={{ marginTop: 24, marginBottom: 10 }}>
        <Text style={styles.title}>قبل ما نبدأ</Text>
        <Text style={styles.sub}>موافقة مهمة</Text>
      </View>

      <Card style={{ borderColor: '#f0d9a8', backgroundColor: '#fffaf0' }}>
        <Text style={styles.warnIcon}>⚠️</Text>
        <Text style={styles.warnTitle}>التطبيق ليس خدمة طوارئ</Text>
        <Text style={styles.body}>
          Renal Compass أداة متابعة يومية لمساعدتك أنت ومرافقك وطبيبك.
          {'\n\n'}
          التطبيق لا يشخّص مرضًا ولا يصف علاجًا ولا يغيّر جرعات الأدوية.
          {'\n\n'}
          لو في أعراض شديدة أو خطر فوري، اتصل بالطبيب أو الإسعاف فورًا.
        </Text>
      </Card>

      <Card>
        <Text style={styles.point}>• بياناتك تُستخدم للمتابعة داخل التطبيق.</Text>
        <Text style={styles.point}>• تسجيل الصوت وصورة التحليل لا يتم تخزينهما بعد المعالجة.</Text>
        <Text style={styles.point}>• أي قرار طبي يخصه الدكتور.</Text>
      </Card>

      <Btn title="فهمت وأوافق" onPress={onAccept} />
      <Btn title="لا أوافق" tone="ghost" onPress={onDecline} />
      <Spacer h={20} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 30, fontWeight: '800', color: '#16302a', textAlign: 'right' },
  sub: { fontSize: 15, color: '#5f7a72', textAlign: 'right', marginTop: 4 },
  warnIcon: { fontSize: 36, textAlign: 'center', marginBottom: 8 },
  warnTitle: { fontSize: 22, fontWeight: '800', color: '#8a4b12', textAlign: 'center', marginBottom: 12 },
  body: { fontSize: 15, color: '#5a4630', lineHeight: 26, textAlign: 'right' },
  point: { fontSize: 14, color: '#3f5d56', lineHeight: 24, textAlign: 'right', marginBottom: 6 },
});
