import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

const SERVICES = [
  { type: 'كهربائي', icon: 'flash', color: '#FF9800' },
  { type: 'سباك', icon: 'water', color: '#2196F3' },
  { type: 'قفال', icon: 'key', color: '#795548' },
  { type: 'أخرى', icon: 'construct', color: '#607D8B' },
];

export default function EmergencyScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(false);

  const handleEmergency = async () => {
    if (!selected) {
      Alert.alert('اختر نوع الخدمة', 'يرجى اختيار نوع الخدمة المطلوبة');
      return;
    }
    setLoading(true);
    try {
      await apiPost('/emergency', { serviceType: selected }, token);
      Alert.alert('تم الإرسال!', 'تم إرسال طلب الطوارئ. سيتم إشعارك عند قبول أحد العمال.', [
        { text: 'حسناً', onPress: () => router.back() },
      ]);
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'فشل إرسال الطلب');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="emergency-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="emergency-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>طلب طارئ</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.alertBox}>
          <Ionicons name="warning" size={40} color="#FFF" />
          <Text style={styles.alertTitle}>خدمة طوارئ سريعة</Text>
          <Text style={styles.alertText}>سيتم إشعار أقرب العمال في مدينتك فوراً</Text>
        </View>

        <Text style={styles.sectionTitle}>اختر نوع الخدمة</Text>

        <View style={styles.grid}>
          {SERVICES.map(s => (
            <TouchableOpacity
              key={s.type}
              testID={`emergency-type-${s.type}`}
              style={[styles.serviceCard, selected === s.type && { borderColor: s.color, borderWidth: 3 }]}
              onPress={() => setSelected(s.type)}
            >
              <View style={[styles.serviceIcon, { backgroundColor: s.color + '20' }]}>
                <Ionicons name={s.icon as any} size={32} color={s.color} />
              </View>
              <Text style={styles.serviceText}>{s.type}</Text>
              {selected === s.type && <Ionicons name="checkmark-circle" size={22} color={s.color} style={styles.check} />}
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          testID="send-emergency-btn"
          style={[styles.emergencyBtn, !selected && styles.btnDisabled]}
          onPress={handleEmergency}
          disabled={loading || !selected}
        >
          {loading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <View style={styles.btnRow}>
              <Ionicons name="alert-circle" size={22} color="#FFF" />
              <Text style={styles.btnText}>إرسال طلب طوارئ</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#D32F2F' },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
  content: { flex: 1, backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24 },
  alertBox: { backgroundColor: '#D32F2F', borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 24 },
  alertTitle: { fontSize: 22, fontWeight: '700', color: '#FFF', marginTop: 12, writingDirection: 'rtl' },
  alertText: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 8, textAlign: 'center', writingDirection: 'rtl' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 16 },
  grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  serviceCard: { width: '47%', backgroundColor: Colors.surface, borderRadius: 16, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  serviceIcon: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  serviceText: { fontSize: 16, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  check: { position: 'absolute', top: 8, left: 8 },
  emergencyBtn: { backgroundColor: '#D32F2F', borderRadius: 14, height: 56, alignItems: 'center', justifyContent: 'center' },
  btnDisabled: { opacity: 0.5 },
  btnRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  btnText: { fontSize: 18, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
});
