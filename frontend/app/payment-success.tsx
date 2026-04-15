import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiGet } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

export default function PaymentSuccessScreen() {
  const { session_id } = useLocalSearchParams<{ session_id: string }>();
  const { token, refreshUser } = useAuth();
  const router = useRouter();
  const [status, setStatus] = useState<'checking' | 'success' | 'failed'>('checking');
  const [message, setMessage] = useState('جاري التحقق من الدفع...');
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (session_id) {
      pollStatus();
    } else {
      setStatus('failed');
      setMessage('لم يتم العثور على معرف الجلسة');
    }
  }, [session_id]);

  const pollStatus = async () => {
    const maxAttempts = 8;
    let currentAttempt = 0;

    const poll = async () => {
      if (currentAttempt >= maxAttempts) {
        setStatus('failed');
        setMessage('انتهت مهلة التحقق. يرجى التحقق من حسابك لاحقاً');
        return;
      }

      try {
        const data = await apiGet(`/payments/status/${session_id}`, token);
        setAttempts(currentAttempt + 1);

        if (data.payment_status === 'paid') {
          setStatus('success');
          setMessage('تم الدفع بنجاح! تم تفعيل اشتراكك Premium');
          await refreshUser();
          return;
        } else if (data.status === 'expired') {
          setStatus('failed');
          setMessage('انتهت صلاحية جلسة الدفع');
          return;
        }

        currentAttempt++;
        setTimeout(poll, 2500);
      } catch (e: any) {
        currentAttempt++;
        if (currentAttempt < maxAttempts) {
          setTimeout(poll, 2500);
        } else {
          setStatus('failed');
          setMessage('فشل التحقق من حالة الدفع');
        }
      }
    };

    poll();
  };

  return (
    <SafeAreaView style={styles.safe} testID="payment-success-screen">
      <View style={styles.container}>
        {status === 'checking' && (
          <>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.title}>جاري التحقق...</Text>
            <Text style={styles.subtitle}>{message}</Text>
          </>
        )}

        {status === 'success' && (
          <>
            <View style={styles.successCircle}>
              <Ionicons name="checkmark" size={48} color="#FFF" />
            </View>
            <Text style={styles.title}>مبروك!</Text>
            <Text style={styles.subtitle}>{message}</Text>
            <View style={styles.premiumCard}>
              <Ionicons name="star" size={32} color={Colors.secondary} />
              <Text style={styles.premiumText}>أنت الآن مشترك Premium</Text>
              <Text style={styles.premiumSub}>استمتع بجميع المميزات</Text>
            </View>
          </>
        )}

        {status === 'failed' && (
          <>
            <View style={styles.failCircle}>
              <Ionicons name="close" size={48} color="#FFF" />
            </View>
            <Text style={styles.title}>عذراً</Text>
            <Text style={styles.subtitle}>{message}</Text>
          </>
        )}

        <TouchableOpacity
          testID="go-home-btn"
          style={styles.homeBtn}
          onPress={() => router.replace('/(tabs)/home')}
        >
          <Text style={styles.homeBtnText}>العودة للرئيسية</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  successCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.success, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  failCircle: { width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.danger, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { fontSize: 28, fontWeight: '700', color: Colors.text, marginTop: 16, writingDirection: 'rtl' },
  subtitle: { fontSize: 16, color: Colors.textMuted, marginTop: 8, textAlign: 'center', writingDirection: 'rtl', lineHeight: 24 },
  premiumCard: { backgroundColor: '#FFF8E1', borderRadius: 20, padding: 24, alignItems: 'center', marginTop: 24, width: '100%', borderWidth: 1, borderColor: Colors.secondary },
  premiumText: { fontSize: 20, fontWeight: '700', color: Colors.text, marginTop: 12, writingDirection: 'rtl' },
  premiumSub: { fontSize: 14, color: Colors.textMuted, marginTop: 4, writingDirection: 'rtl' },
  homeBtn: { backgroundColor: Colors.primary, borderRadius: 14, paddingHorizontal: 32, paddingVertical: 16, marginTop: 32 },
  homeBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
});
