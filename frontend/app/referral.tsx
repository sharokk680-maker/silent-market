import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiGet } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

type ReferralInfo = {
  referralCode: string;
  totalReferrals: number;
  pendingReferrals: number;
  referredUsers: { name: string; date: string; isRewarded: boolean }[];
  needMore: number;
};

export default function ReferralScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [info, setInfo] = useState<ReferralInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReferral();
  }, []);

  const loadReferral = async () => {
    try {
      const data = await apiGet('/referral', token);
      setInfo(data);
    } catch (e) {
      console.log('Failed to load referral:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    if (!info) return;
    try {
      await Share.share({
        message: `انضم إلى السوق الصامت - Silent Market!\nاستخدم كود الإحالة: ${info.referralCode}\nخدمات الجيران بهدوء 🌿`,
      });
    } catch (e) {
      console.log('Share failed:', e);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View></SafeAreaView>
    );
  }

  const progress = info ? Math.min(((info.pendingReferrals % 3) || (info.pendingReferrals > 0 ? 3 : 0)) / 3, 1) : 0;

  return (
    <SafeAreaView style={styles.safe} testID="referral-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="referral-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>إحالة الأصدقاء</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.codeCard}>
          <Ionicons name="gift" size={40} color={Colors.secondary} />
          <Text style={styles.codeLabel}>كود الإحالة الخاص بك</Text>
          <View style={styles.codeBox}>
            <Text style={styles.codeText}>{info?.referralCode || '-'}</Text>
          </View>
          <TouchableOpacity testID="share-referral-btn" style={styles.shareBtn} onPress={handleShare}>
            <Ionicons name="share-social" size={20} color="#FFF" />
            <Text style={styles.shareBtnText}>مشاركة الكود</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>كيف يعمل النظام؟</Text>
          <View style={styles.step}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>1</Text></View>
            <Text style={styles.stepText}>شارك كود الإحالة مع أصدقائك</Text>
          </View>
          <View style={styles.step}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>2</Text></View>
            <Text style={styles.stepText}>عندما يسجل 3 أصدقاء بكودك</Text>
          </View>
          <View style={styles.step}>
            <View style={styles.stepNum}><Text style={styles.stepNumText}>3</Text></View>
            <Text style={styles.stepText}>تحصل أنت وأصدقاؤك على شهر مجاني Premium</Text>
          </View>
        </View>

        <View style={styles.progressCard}>
          <Text style={styles.progressTitle}>تقدمك</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {info?.pendingReferrals || 0} من 3 إحالات للمكافأة القادمة
          </Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>{info?.totalReferrals || 0}</Text>
              <Text style={styles.statLabel}>إجمالي الإحالات</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={styles.statNum}>{info?.pendingReferrals || 0}</Text>
              <Text style={styles.statLabel}>بانتظار المكافأة</Text>
            </View>
          </View>
        </View>

        {info && info.referredUsers.length > 0 && (
          <View style={styles.listSection}>
            <Text style={styles.listTitle}>الأصدقاء المدعوون</Text>
            {info.referredUsers.map((u, idx) => (
              <View key={idx} style={styles.referralItem}>
                <View style={styles.referralAvatar}>
                  <Text style={styles.referralAvatarText}>{u.name.charAt(0)}</Text>
                </View>
                <View style={styles.referralInfo}>
                  <Text style={styles.referralName}>{u.name}</Text>
                  <Text style={styles.referralDate}>{u.date ? new Date(u.date).toLocaleDateString('ar-MA') : ''}</Text>
                </View>
                {u.isRewarded && <Ionicons name="checkmark-circle" size={20} color={Colors.success} />}
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  content: { padding: 20, paddingBottom: 40 },
  codeCard: { backgroundColor: Colors.surface, borderRadius: 20, padding: 28, alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  codeLabel: { fontSize: 16, color: Colors.textMuted, marginTop: 12, writingDirection: 'rtl' },
  codeBox: { backgroundColor: Colors.primaryLight, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14, marginTop: 12, borderWidth: 2, borderColor: Colors.primary, borderStyle: 'dashed' },
  codeText: { fontSize: 24, fontWeight: '800', color: Colors.primary, letterSpacing: 4 },
  shareBtn: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 14, marginTop: 16, gap: 8 },
  shareBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
  infoCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  infoTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 16 },
  step: { flexDirection: 'row-reverse', alignItems: 'center', marginBottom: 14, gap: 12 },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  stepText: { fontSize: 14, color: Colors.text, flex: 1, textAlign: 'right', writingDirection: 'rtl' },
  progressCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 20, marginBottom: 20, borderWidth: 1, borderColor: Colors.border },
  progressTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 16 },
  progressBar: { height: 10, backgroundColor: Colors.borderLight, borderRadius: 5, overflow: 'hidden', marginBottom: 10 },
  progressFill: { height: '100%', backgroundColor: Colors.secondary, borderRadius: 5 },
  progressText: { fontSize: 13, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl' },
  statsRow: { flexDirection: 'row-reverse', marginTop: 20 },
  stat: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 24, fontWeight: '700', color: Colors.primary },
  statLabel: { fontSize: 12, color: Colors.textMuted, marginTop: 4, writingDirection: 'rtl' },
  statDivider: { width: 1, backgroundColor: Colors.border },
  listSection: { marginTop: 4 },
  listTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  referralItem: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 10, gap: 12, borderWidth: 1, borderColor: Colors.borderLight },
  referralAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  referralAvatarText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  referralInfo: { flex: 1 },
  referralName: { fontSize: 15, fontWeight: '600', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  referralDate: { fontSize: 12, color: Colors.textMuted, textAlign: 'right', marginTop: 2 },
});
