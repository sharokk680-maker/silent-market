import { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

const BADGES = [
  { id: 'محترم', icon: '🤝', label: 'محترم', desc: 'تعامل بأخلاق عالية' },
  { id: 'سريع', icon: '⚡', label: 'سريع', desc: 'أنجز بسرعة' },
  { id: 'بشوش', icon: '😊', label: 'بشوش', desc: 'ابتسامة ووجه طلق' },
  { id: 'متقن', icon: '🔧', label: 'متقن', desc: 'شغل نظيف' },
  { id: 'ملتزم', icon: '🕰️', label: 'ملتزم', desc: 'حضر في الموعد' },
  { id: 'أمين', icon: '📦', label: 'أمين', desc: 'لا يلمس شيئاً خارج الخدمة' },
  { id: 'نظيف', icon: '🧼', label: 'نظيف', desc: 'ترك المكان نظيفاً' },
  { id: 'متواصل', icon: '📞', label: 'متواصل', desc: 'يرد على المكالمات' },
];

const TIP_OPTIONS = [10, 20, 30, 50];

export default function GratitudeScreen() {
  const { id: toUserId, name: workerName, serviceId } = useLocalSearchParams<{ id: string; name: string; serviceId: string }>();
  const { token } = useAuth();
  const router = useRouter();
  const [selectedBadges, setSelectedBadges] = useState<string[]>([]);
  const [tipAmount, setTipAmount] = useState(0);
  const [customTip, setCustomTip] = useState('');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const [stars, setStars] = useState(0);

  const toggleBadge = (id: string) => {
    setSelectedBadges(prev => prev.includes(id) ? prev.filter(b => b !== id) : [...prev, id]);
  };

  const handleSend = async () => {
    if (stars === 0) { Alert.alert('تقييم مطلوب', 'يرجى اختيار عدد النجوم'); return; }
    setLoading(true);
    try {
      const finalTip = customTip ? parseFloat(customTip) : tipAmount;
      // Send rating
      await apiPost('/ratings', { toUserId, serviceId: serviceId || '', stars, comment }, token);
      // Send gratitude (badges + tip)
      if (selectedBadges.length > 0 || finalTip > 0) {
        await apiPost('/gratitude', { toUserId, serviceId: serviceId || '', tipAmount: finalTip, badges: selectedBadges, comment }, token);
      }
      Alert.alert('شكراً لك! 💚', 'تم إرسال تقييمك وامتنانك بنجاح', [{ text: 'حسناً', onPress: () => router.back() }]);
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'فشل الإرسال');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="gratitude-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="gratitude-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>شكر وتقدير</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.workerCard}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{(workerName || '؟').charAt(0)}</Text></View>
          <Text style={styles.workerName}>{workerName || 'عامل'}</Text>
          <Text style={styles.workerSub}>كيف كانت تجربتك؟</Text>
        </View>

        <Text style={styles.sectionTitle}>⭐ التقييم</Text>
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map(i => (
            <TouchableOpacity key={i} testID={`star-${i}`} onPress={() => setStars(i)}>
              <Ionicons name={i <= stars ? 'star' : 'star-outline'} size={40} color={i <= stars ? '#FFD700' : Colors.textLight} />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>🏅 شارات التقدير</Text>
        <Text style={styles.sectionSub}>اختر الشارات التي تعبر عن تجربتك</Text>
        <View style={styles.badgesGrid}>
          {BADGES.map(b => (
            <TouchableOpacity key={b.id} testID={`badge-${b.id}`} style={[styles.badgeItem, selectedBadges.includes(b.id) && styles.badgeSelected]} onPress={() => toggleBadge(b.id)}>
              <Text style={styles.badgeIcon}>{b.icon}</Text>
              <Text style={[styles.badgeLabel, selectedBadges.includes(b.id) && styles.badgeLabelSelected]}>{b.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.sectionTitle}>💝 إكرامية (اختياري)</Text>
        <Text style={styles.sectionSub}>المبلغ بالكامل للعامل - بدون عمولة</Text>
        <View style={styles.tipRow}>
          {TIP_OPTIONS.map(t => (
            <TouchableOpacity key={t} testID={`tip-${t}`} style={[styles.tipBtn, tipAmount === t && styles.tipBtnActive]} onPress={() => { setTipAmount(t); setCustomTip(''); }}>
              <Text style={[styles.tipText, tipAmount === t && styles.tipTextActive]}>{t} د</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput testID="custom-tip-input" style={styles.tipInput} placeholder="مبلغ مخصص (درهم)" placeholderTextColor={Colors.textLight} value={customTip} onChangeText={(v) => { setCustomTip(v); setTipAmount(0); }} keyboardType="numeric" textAlign="right" writingDirection="rtl" />

        <Text style={styles.sectionTitle}>💬 تعليق (اختياري)</Text>
        <TextInput testID="gratitude-comment" style={styles.commentInput} placeholder="اكتب تعليقاً..." placeholderTextColor={Colors.textLight} value={comment} onChangeText={setComment} multiline textAlign="right" writingDirection="rtl" />

        <TouchableOpacity testID="send-gratitude-btn" style={styles.sendBtn} onPress={handleSend} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFF" /> : (
            <View style={styles.sendRow}><Ionicons name="heart" size={20} color="#FFF" /><Text style={styles.sendText}>إرسال الامتنان</Text></View>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  scroll: { padding: 20, paddingBottom: 40 },
  workerCard: { backgroundColor: Colors.surface, borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: Colors.border },
  avatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 28, fontWeight: '700', color: Colors.primary },
  workerName: { fontSize: 20, fontWeight: '700', color: Colors.text, marginTop: 12, writingDirection: 'rtl' },
  workerSub: { fontSize: 14, color: Colors.textMuted, marginTop: 4, writingDirection: 'rtl' },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 4, marginTop: 8 },
  sectionSub: { fontSize: 13, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', marginBottom: 12 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 20 },
  badgesGrid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginBottom: 20 },
  badgeItem: { width: '23%', backgroundColor: Colors.surface, borderRadius: 14, padding: 12, alignItems: 'center', borderWidth: 1.5, borderColor: Colors.border },
  badgeSelected: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  badgeIcon: { fontSize: 24 },
  badgeLabel: { fontSize: 11, fontWeight: '600', color: Colors.textMuted, marginTop: 4, writingDirection: 'rtl' },
  badgeLabelSelected: { color: Colors.primary },
  tipRow: { flexDirection: 'row-reverse', gap: 10, marginBottom: 12 },
  tipBtn: { flex: 1, backgroundColor: Colors.surface, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1.5, borderColor: Colors.border },
  tipBtnActive: { borderColor: Colors.secondary, backgroundColor: '#FFF8E1' },
  tipText: { fontSize: 16, fontWeight: '700', color: Colors.textMuted },
  tipTextActive: { color: Colors.secondary },
  tipInput: { backgroundColor: Colors.surface, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: Colors.text, marginBottom: 20, writingDirection: 'rtl', textAlign: 'right' },
  commentInput: { backgroundColor: Colors.surface, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: Colors.text, height: 80, marginBottom: 24, writingDirection: 'rtl', textAlign: 'right', textAlignVertical: 'top' },
  sendBtn: { backgroundColor: Colors.primary, borderRadius: 14, height: 54, alignItems: 'center', justifyContent: 'center' },
  sendRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  sendText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
});
