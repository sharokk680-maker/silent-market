import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function SubscriptionScreen() {
  const { user, token, refreshUser } = useAuth();
  const router = useRouter();
  const [promoCode, setPromoCode] = useState('');
  const [loading, setLoading] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  const handleStripeCheckout = async (plan: string) => {
    setLoading(plan);
    try {
      const originUrl = Platform.OS === 'web'
        ? window.location.origin
        : API_URL || '';
      const data = await apiPost('/payments/checkout', { plan, originUrl }, token);
      if (data.url) {
        if (Platform.OS === 'web') {
          window.location.href = data.url;
        } else {
          await Linking.openURL(data.url);
        }
      }
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'فشل بدء عملية الدفع');
    } finally {
      setLoading('');
    }
  };

  const handlePromo = async () => {
    if (!promoCode.trim()) return;
    setPromoLoading(true);
    try {
      const data = await apiPost('/subscription/promo', { code: promoCode.trim() }, token);
      await refreshUser();
      Alert.alert('مبروك!', data.message || 'تم تفعيل الكود', [{ text: 'حسناً' }]);
      setPromoCode('');
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'كود غير صالح');
    } finally {
      setPromoLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="subscription-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="sub-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>الاشتراكات</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {user?.isPremium ? (
          <View style={styles.currentPlan}>
            <Ionicons name="star" size={28} color={Colors.secondary} />
            <Text style={styles.currentPlanTitle}>أنت مشترك في Premium</Text>
            <Text style={styles.currentPlanExpiry}>
              ينتهي في: {user.premiumExpiryDate ? new Date(user.premiumExpiryDate).toLocaleDateString('ar-MA') : '-'}
            </Text>
          </View>
        ) : (
          <View style={styles.freePlanInfo}>
            <Ionicons name="information-circle-outline" size={24} color={Colors.textMuted} />
            <Text style={styles.freePlanText}>أنت على الخطة المجانية. قم بالترقية للاستفادة من جميع المميزات</Text>
          </View>
        )}

        <Text style={styles.sectionTitle}>اختر خطتك</Text>

        <TouchableOpacity testID="monthly-plan-btn" style={styles.planCard} onPress={() => handleStripeCheckout('monthly')} disabled={!!loading}>
          <View style={styles.planHeader}>
            <View style={styles.planBadge}><Text style={styles.planBadgeText}>شهري</Text></View>
            <View>
              <Text style={styles.planPrice}>9.99 درهم</Text>
              <Text style={styles.planPeriod}>/ شهر</Text>
            </View>
          </View>
          <View style={styles.planFeatures}>
            <View style={styles.featureRow}><Ionicons name="checkmark-circle" size={18} color={Colors.success} /><Text style={styles.featureText}>نشر خدمات غير محدود</Text></View>
            <View style={styles.featureRow}><Ionicons name="checkmark-circle" size={18} color={Colors.success} /><Text style={styles.featureText}>بدء محادثات غير محدود</Text></View>
            <View style={styles.featureRow}><Ionicons name="checkmark-circle" size={18} color={Colors.success} /><Text style={styles.featureText}>أولوية الظهور في جدار الصمت</Text></View>
          </View>
          <View style={styles.stripeBtnRow}>
            <Ionicons name="card-outline" size={18} color="#FFF" />
            <Text style={styles.stripeBtnText}>ادفع عبر Stripe</Text>
          </View>
          {loading === 'monthly' && <ActivityIndicator color={Colors.primary} style={{ marginTop: 8 }} />}
        </TouchableOpacity>

        <TouchableOpacity testID="annual-plan-btn" style={[styles.planCard, styles.planCardHighlight]} onPress={() => handleStripeCheckout('annual')} disabled={!!loading}>
          <View style={styles.saveBadge}><Text style={styles.saveBadgeText}>وفر 59%</Text></View>
          <View style={styles.planHeader}>
            <View style={[styles.planBadge, { backgroundColor: Colors.secondary }]}><Text style={styles.planBadgeText}>سنوي</Text></View>
            <View>
              <Text style={styles.planPrice}>49 درهم</Text>
              <Text style={styles.planPeriod}>/ سنة</Text>
            </View>
          </View>
          <View style={styles.planFeatures}>
            <View style={styles.featureRow}><Ionicons name="checkmark-circle" size={18} color={Colors.success} /><Text style={styles.featureText}>جميع مميزات الخطة الشهرية</Text></View>
            <View style={styles.featureRow}><Ionicons name="checkmark-circle" size={18} color={Colors.success} /><Text style={styles.featureText}>توفير أكثر من النصف</Text></View>
          </View>
          <View style={[styles.stripeBtnRow, { backgroundColor: Colors.secondary }]}>
            <Ionicons name="card-outline" size={18} color="#FFF" />
            <Text style={styles.stripeBtnText}>ادفع عبر Stripe</Text>
          </View>
          {loading === 'annual' && <ActivityIndicator color={Colors.secondary} style={{ marginTop: 8 }} />}
        </TouchableOpacity>

        <Text style={styles.sectionTitle}>لديك كود ترويجي؟</Text>
        <View style={styles.promoRow}>
          <TouchableOpacity testID="apply-promo-btn" style={styles.promoBtn} onPress={handlePromo} disabled={promoLoading}>
            {promoLoading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.promoBtnText}>تفعيل</Text>}
          </TouchableOpacity>
          <TextInput
            testID="promo-code-input"
            style={styles.promoInput}
            placeholder="أدخل الكود هنا"
            placeholderTextColor={Colors.textLight}
            value={promoCode}
            onChangeText={setPromoCode}
            autoCapitalize="characters"
            textAlign="right"
            writingDirection="rtl"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  content: { padding: 20, paddingBottom: 40 },
  currentPlan: { backgroundColor: '#FFF8E1', borderRadius: 16, padding: 20, alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: Colors.secondary },
  currentPlanTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, marginTop: 8, writingDirection: 'rtl' },
  currentPlanExpiry: { fontSize: 14, color: Colors.textMuted, marginTop: 4, writingDirection: 'rtl' },
  freePlanInfo: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12, padding: 16, marginBottom: 24, gap: 10, borderWidth: 1, borderColor: Colors.border },
  freePlanText: { fontSize: 14, color: Colors.textMuted, flex: 1, textAlign: 'right', writingDirection: 'rtl' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 16 },
  planCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  planCardHighlight: { borderColor: Colors.secondary, borderWidth: 2 },
  saveBadge: { position: 'absolute', top: -10, left: 16, backgroundColor: Colors.danger, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8 },
  saveBadgeText: { fontSize: 12, fontWeight: '700', color: '#FFF' },
  planHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  planBadge: { backgroundColor: Colors.primary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  planBadgeText: { fontSize: 13, fontWeight: '700', color: '#FFF' },
  planPrice: { fontSize: 24, fontWeight: '700', color: Colors.text, textAlign: 'right' },
  planPeriod: { fontSize: 13, color: Colors.textMuted, textAlign: 'right' },
  planFeatures: { gap: 10 },
  featureRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  featureText: { fontSize: 14, color: Colors.text, writingDirection: 'rtl' },
  promoRow: { flexDirection: 'row-reverse', gap: 12 },
  promoInput: { flex: 1, backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, height: 50, fontSize: 15, color: Colors.text, writingDirection: 'rtl', textAlign: 'right' },
  promoBtn: { backgroundColor: Colors.secondary, borderRadius: 14, paddingHorizontal: 24, height: 50, alignItems: 'center', justifyContent: 'center' },
  promoBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
  stripeBtnRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary, borderRadius: 12, paddingVertical: 12, marginTop: 16, gap: 8 },
  stripeBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
});
