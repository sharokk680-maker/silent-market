import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiGet, apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

type Transaction = { id: string; amount: number; type: string; reason: string; createdAt: string };

export default function PointsScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [balance, setBalance] = useState(0);
  const [totalEarned, setTotalEarned] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [bonusClaimed, setBonusClaimed] = useState(false);

  const loadData = async () => {
    try {
      const [pts, hist] = await Promise.all([
        apiGet('/points', token),
        apiGet('/points/history', token),
      ]);
      setBalance(pts.balance || 0);
      setTotalEarned(pts.totalEarned || 0);
      setTotalSpent(pts.totalSpent || 0);
      setTransactions(hist.transactions || []);
    } catch (e) { console.log('Points error:', e); }
  };

  useEffect(() => { loadData().finally(() => setLoading(false)); }, []);

  const claimBonus = async () => {
    try {
      await apiPost('/points/welcome-bonus', {}, token);
      setBonusClaimed(true);
      loadData();
    } catch (e: any) {
      setBonusClaimed(true);
    }
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return 'الآن';
    if (hours < 24) return `منذ ${hours} س`;
    return `منذ ${Math.floor(hours / 24)} ي`;
  };

  if (loading) {
    return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe} testID="points-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="points-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>نقاط الامتنان</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={false} onRefresh={loadData} tintColor={Colors.primary} />}>
        <View style={styles.balanceCard}>
          <Text style={styles.balanceIcon}>💚</Text>
          <Text style={styles.balanceNum}>{balance}</Text>
          <Text style={styles.balanceLabel}>نقطة امتنان</Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statNum}>+{totalEarned}</Text>
              <Text style={styles.statLabel}>مكتسبة</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <Text style={[styles.statNum, { color: Colors.danger }]}>-{totalSpent}</Text>
              <Text style={styles.statLabel}>منصرفة</Text>
            </View>
          </View>
        </View>

        {!bonusClaimed && balance === 0 && (
          <TouchableOpacity testID="claim-bonus-btn" style={styles.bonusCard} onPress={claimBonus}>
            <Ionicons name="gift" size={28} color={Colors.secondary} />
            <View style={styles.bonusInfo}>
              <Text style={styles.bonusTitle}>بونص ترحيب! 🎁</Text>
              <Text style={styles.bonusSub}>احصل على 20 نقطة امتنان مجاناً</Text>
            </View>
            <Ionicons name="chevron-back" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
        )}

        <View style={styles.actionsRow}>
          <TouchableOpacity testID="help-requests-btn" style={styles.actionBtn} onPress={() => router.push('/help-requests')}>
            <Ionicons name="hand-left" size={24} color={Colors.primary} />
            <Text style={styles.actionText}>طلبات المساعدة</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>سجل المعاملات</Text>
        {transactions.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="receipt-outline" size={40} color={Colors.textLight} />
            <Text style={styles.emptyText}>لا توجد معاملات بعد</Text>
          </View>
        ) : (
          transactions.map(t => (
            <View key={t.id} style={styles.txnItem}>
              <View style={[styles.txnIcon, { backgroundColor: t.amount > 0 ? '#E8F5E9' : '#FFEBEE' }]}>
                <Ionicons name={t.amount > 0 ? 'arrow-down' : 'arrow-up'} size={18} color={t.amount > 0 ? Colors.success : Colors.danger} />
              </View>
              <View style={styles.txnInfo}>
                <Text style={styles.txnReason}>{t.reason}</Text>
                <Text style={styles.txnTime}>{timeAgo(t.createdAt)}</Text>
              </View>
              <Text style={[styles.txnAmount, { color: t.amount > 0 ? Colors.success : Colors.danger }]}>
                {t.amount > 0 ? '+' : ''}{t.amount}
              </Text>
            </View>
          ))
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
  scroll: { padding: 20, paddingBottom: 40 },
  balanceCard: { backgroundColor: Colors.primary, borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 20 },
  balanceIcon: { fontSize: 36 },
  balanceNum: { fontSize: 48, fontWeight: '800', color: '#FFF', marginTop: 8 },
  balanceLabel: { fontSize: 16, color: 'rgba(255,255,255,0.8)', marginTop: 4, writingDirection: 'rtl' },
  statsRow: { flexDirection: 'row-reverse', marginTop: 20, width: '100%' },
  stat: { flex: 1, alignItems: 'center' },
  statNum: { fontSize: 20, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2, writingDirection: 'rtl' },
  statDivider: { width: 1, backgroundColor: 'rgba(255,255,255,0.3)' },
  bonusCard: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#FFF8E1', borderRadius: 16, padding: 18, marginBottom: 20, gap: 12, borderWidth: 1, borderColor: Colors.secondary },
  bonusInfo: { flex: 1 },
  bonusTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  bonusSub: { fontSize: 13, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', marginTop: 2 },
  actionsRow: { marginBottom: 24 },
  actionBtn: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 16, gap: 12, borderWidth: 1, borderColor: Colors.border },
  actionText: { fontSize: 16, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  emptyCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 12, writingDirection: 'rtl' },
  txnItem: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 8, gap: 12, borderWidth: 1, borderColor: Colors.borderLight },
  txnIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  txnInfo: { flex: 1 },
  txnReason: { fontSize: 14, fontWeight: '500', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  txnTime: { fontSize: 11, color: Colors.textLight, textAlign: 'right', marginTop: 2 },
  txnAmount: { fontSize: 18, fontWeight: '700' },
});
