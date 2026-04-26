import { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, FlatList, TextInput, Modal, Alert, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiGet, apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

type HelpRequest = {
  id: string; userId: string; userName: string; title: string;
  description: string; pointsRequired: number; city: string;
  neighborhood: string; status: string; acceptedByName: string | null; createdAt: string;
};

export default function HelpRequestsScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [points, setPoints] = useState('');
  const [creating, setCreating] = useState(false);

  const loadRequests = async () => {
    try {
      const data = await apiGet('/help-requests', token);
      setRequests(data.helpRequests || []);
    } catch (e) { console.log('Help requests error:', e); }
  };

  useEffect(() => { loadRequests().finally(() => setLoading(false)); }, []);

  const onRefresh = async () => { setRefreshing(true); await loadRequests(); setRefreshing(false); };

  const handleCreate = async () => {
    if (!title.trim()) { Alert.alert('خطأ', 'يرجى كتابة عنوان الطلب'); return; }
    setCreating(true);
    try {
      await apiPost('/help-requests', { title: title.trim(), description: description.trim(), pointsRequired: parseInt(points) || 0 }, token);
      setTitle(''); setDescription(''); setPoints(''); setShowCreate(false);
      Alert.alert('تم النشر! 🤝', 'سيتم إشعارك عند قبول أحد الجيران');
      loadRequests();
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'فشل النشر');
    } finally {
      setCreating(false);
    }
  };

  const handleAccept = async (id: string) => {
    try {
      await apiPost(`/help-requests/${id}/accept`, {}, token);
      Alert.alert('تم القبول! 💚', 'ستحصل على نقاط امتنان عند إتمام المساعدة');
      loadRequests();
    } catch (e: any) {
      Alert.alert('خطأ', e.message || 'فشل القبول');
    }
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return 'الآن';
    if (hours < 24) return `منذ ${hours} ساعة`;
    return `منذ ${Math.floor(hours / 24)} يوم`;
  };

  const renderRequest = ({ item }: { item: HelpRequest }) => {
    const isMine = item.userId === user?.id;
    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.userRow}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{item.userName.charAt(0)}</Text></View>
            <View>
              <Text style={styles.userName}>{item.userName}</Text>
              <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
            </View>
          </View>
          {item.pointsRequired > 0 && (
            <View style={styles.pointsBadge}>
              <Text style={styles.pointsText}>💚 {item.pointsRequired}</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardTitle}>{item.title}</Text>
        {item.description ? <Text style={styles.cardDesc}>{item.description}</Text> : null}
        <View style={styles.cardFooter}>
          <Text style={styles.locationText}><Ionicons name="location-outline" size={12} color={Colors.textMuted} /> {item.city} - {item.neighborhood}</Text>
          {item.status === 'pending' && !isMine ? (
            <TouchableOpacity testID={`accept-help-${item.id}`} style={styles.acceptBtn} onPress={() => handleAccept(item.id)}>
              <Text style={styles.acceptText}>أساعد 🤝</Text>
            </TouchableOpacity>
          ) : item.status === 'accepted' ? (
            <View style={styles.acceptedBadge}><Text style={styles.acceptedText}>تم القبول ✅</Text></View>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} testID="help-requests-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="help-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>طلبات المساعدة</Text>
        <TouchableOpacity testID="create-help-btn" onPress={() => setShowCreate(true)} style={styles.addBtn}>
          <Ionicons name="add" size={24} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={item => item.id}
          renderItem={renderRequest}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="hand-left-outline" size={56} color={Colors.primaryLight} />
              <Text style={styles.emptyTitle}>لا توجد طلبات</Text>
              <Text style={styles.emptyText}>كن أول من يطلب مساعدة من الجيران</Text>
            </View>
          }
        />
      )}

      <Modal visible={showCreate} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>طلب مساعدة جديد</Text>
              <TouchableOpacity testID="close-create-help" onPress={() => setShowCreate(false)}><Ionicons name="close" size={24} color={Colors.text} /></TouchableOpacity>
            </View>
            <TextInput testID="help-title-input" style={styles.input} placeholder="ماذا تحتاج؟ *" placeholderTextColor={Colors.textLight} value={title} onChangeText={setTitle} textAlign="right" writingDirection="rtl" />
            <TextInput testID="help-desc-input" style={[styles.input, { height: 80, textAlignVertical: 'top' }]} placeholder="تفاصيل إضافية..." placeholderTextColor={Colors.textLight} value={description} onChangeText={setDescription} multiline textAlign="right" writingDirection="rtl" />
            <TextInput testID="help-points-input" style={styles.input} placeholder="نقاط الامتنان المقدمة (اختياري)" placeholderTextColor={Colors.textLight} value={points} onChangeText={setPoints} keyboardType="numeric" textAlign="right" writingDirection="rtl" />
            <TouchableOpacity testID="submit-help-btn" style={styles.submitBtn} onPress={handleCreate} disabled={creating}>
              {creating ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitText}>نشر الطلب 🤝</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 16, paddingBottom: 24 },
  card: { backgroundColor: Colors.surface, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: Colors.borderLight },
  cardHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  userRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 14, fontWeight: '700', color: Colors.primary },
  userName: { fontSize: 14, fontWeight: '600', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  time: { fontSize: 11, color: Colors.textLight },
  pointsBadge: { backgroundColor: '#E8F5E9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  pointsText: { fontSize: 13, fontWeight: '700', color: Colors.success },
  cardTitle: { fontSize: 16, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 4 },
  cardDesc: { fontSize: 14, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', marginBottom: 10, lineHeight: 22 },
  cardFooter: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  locationText: { fontSize: 12, color: Colors.textMuted, writingDirection: 'rtl' },
  acceptBtn: { backgroundColor: Colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  acceptText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
  acceptedBadge: { backgroundColor: '#E8F5E9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  acceptedText: { fontSize: 12, fontWeight: '600', color: Colors.success },
  emptyState: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: Colors.text, marginTop: 16, writingDirection: 'rtl' },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 8, writingDirection: 'rtl' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  modalHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  input: { backgroundColor: Colors.background, borderRadius: 12, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, paddingVertical: 12, fontSize: 15, color: Colors.text, marginBottom: 12, writingDirection: 'rtl', textAlign: 'right' },
  submitBtn: { backgroundColor: Colors.primary, borderRadius: 14, height: 50, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
});
