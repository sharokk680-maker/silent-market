import { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { apiGet } from '../../src/utils/api';
import { Ionicons } from '@expo/vector-icons';
import { AdBanner } from '../../src/components/Ads';

type Worker = {
  id: string; name: string; city: string; neighborhood: string;
  rating: number; totalRatings: number; workerLevel: string;
};
type ActiveUser = { userId: string; userName: string; servicesCount: number };

const LEVEL_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  diamond: { icon: 'diamond', color: '#B388FF', label: 'ماسي' },
  gold: { icon: 'trophy', color: '#FFD700', label: 'ذهبي' },
  silver: { icon: 'medal', color: '#C0C0C0', label: 'فضي' },
  bronze: { icon: 'shield-half', color: '#CD7F32', label: 'برونزي' },
};

export default function LeaderboardScreen() {
  const { token } = useAuth();
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [active, setActive] = useState<ActiveUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const data = await apiGet('/leaderboard', token);
      setWorkers(data.topWorkers || []);
      setActive(data.topActive || []);
    } catch (e) {
      console.log('Leaderboard error:', e);
    }
  };

  useEffect(() => { loadData().finally(() => setLoading(false)); }, []);

  const onRefresh = async () => { setRefreshing(true); await loadData(); setRefreshing(false); };

  const renderStars = (rating: number) => {
    const full = Math.floor(rating);
    const half = rating - full >= 0.5;
    const stars = [];
    for (let i = 0; i < full; i++) stars.push(<Ionicons key={`f${i}`} name="star" size={14} color="#FFD700" />);
    if (half) stars.push(<Ionicons key="h" name="star-half" size={14} color="#FFD700" />);
    return <View style={styles.starsRow}>{stars}</View>;
  };

  if (loading) {
    return <SafeAreaView style={styles.safe}><View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View></SafeAreaView>;
  }

  return (
    <SafeAreaView style={styles.safe} testID="leaderboard-screen">
      <View style={styles.header}>
        <Ionicons name="trophy" size={24} color={Colors.secondary} />
        <Text style={styles.headerTitle}>لوحة الشرف</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}>
        <View style={styles.weekBadge}>
          <Ionicons name="calendar" size={16} color={Colors.primary} />
          <Text style={styles.weekText}>تحديث أسبوعي</Text>
        </View>

        <Text style={styles.sectionTitle}>أفضل العمال</Text>
        {workers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="people-outline" size={40} color={Colors.textLight} />
            <Text style={styles.emptyText}>لا توجد تقييمات بعد</Text>
          </View>
        ) : (
          workers.map((w, idx) => {
            const level = LEVEL_CONFIG[w.workerLevel] || LEVEL_CONFIG.bronze;
            return (
              <View key={w.id} style={styles.workerCard}>
                <View style={styles.rank}>
                  <Text style={[styles.rankText, idx < 3 && { color: Colors.secondary }]}>{idx + 1}</Text>
                </View>
                <View style={styles.workerInfo}>
                  <View style={styles.nameRow}>
                    <Text style={styles.workerName}>{w.name}</Text>
                    <View style={[styles.levelBadge, { backgroundColor: level.color + '30' }]}>
                      <Ionicons name={level.icon as any} size={12} color={level.color} />
                      <Text style={[styles.levelText, { color: level.color }]}>{level.label}</Text>
                    </View>
                  </View>
                  <View style={styles.ratingRow}>
                    {renderStars(w.rating)}
                    <Text style={styles.ratingText}>{w.rating} ({w.totalRatings} تقييم)</Text>
                  </View>
                  <Text style={styles.cityText}>{w.city} - {w.neighborhood}</Text>
                </View>
                {idx === 0 && <Ionicons name="trophy" size={28} color="#FFD700" />}
                {idx === 1 && <Ionicons name="trophy" size={24} color="#C0C0C0" />}
                {idx === 2 && <Ionicons name="trophy" size={22} color="#CD7F32" />}
              </View>
            );
          })
        )}

        <Text style={[styles.sectionTitle, { marginTop: 24 }]}>أنشط المستخدمين هذا الأسبوع</Text>
        {active.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name="flash-outline" size={40} color={Colors.textLight} />
            <Text style={styles.emptyText}>لا توجد نشاطات هذا الأسبوع</Text>
          </View>
        ) : (
          active.map((a, idx) => (
            <View key={a.userId} style={styles.activeCard}>
              <View style={styles.activeRank}><Text style={styles.activeRankText}>{idx + 1}</Text></View>
              <Text style={styles.activeName}>{a.userName}</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{a.servicesCount} خدمة</Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
      <AdBanner />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border, gap: 10 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  scroll: { padding: 16, paddingBottom: 24 },
  weekBadge: { flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-end', backgroundColor: Colors.primaryLight, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, gap: 6, marginBottom: 16 },
  weekText: { fontSize: 13, color: Colors.primary, fontWeight: '500', writingDirection: 'rtl' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  emptyCard: { backgroundColor: Colors.surface, borderRadius: 16, padding: 32, alignItems: 'center', borderWidth: 1, borderColor: Colors.border },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 12, writingDirection: 'rtl' },
  workerCard: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: Colors.borderLight, gap: 12 },
  rank: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  workerInfo: { flex: 1 },
  nameRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  workerName: { fontSize: 16, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  levelBadge: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, gap: 4 },
  levelText: { fontSize: 11, fontWeight: '700' },
  ratingRow: { flexDirection: 'row-reverse', alignItems: 'center', marginTop: 4, gap: 6 },
  starsRow: { flexDirection: 'row-reverse' },
  ratingText: { fontSize: 12, color: Colors.textMuted },
  cityText: { fontSize: 12, color: Colors.textLight, textAlign: 'right', marginTop: 2, writingDirection: 'rtl' },
  activeCard: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: Colors.borderLight, gap: 12 },
  activeRank: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.secondary, alignItems: 'center', justifyContent: 'center' },
  activeRankText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
  activeName: { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  countBadge: { backgroundColor: Colors.primaryLight, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  countText: { fontSize: 12, fontWeight: '600', color: Colors.primary, writingDirection: 'rtl' },
});
