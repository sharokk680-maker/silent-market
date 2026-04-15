import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { apiGet } from '../../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

type Conversation = {
  userId: string; userName: string; profileImage: string;
  lastMessage: string; lastTimestamp: string; unreadCount: number;
};

export default function MessagesScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(async () => {
    try {
      const data = await apiGet('/conversations', token);
      setConversations(data.conversations || []);
    } catch (e) {
      console.log('Failed to load conversations:', e);
    }
  }, [token]);

  useEffect(() => {
    loadConversations().finally(() => setLoading(false));
    const interval = setInterval(loadConversations, 15000);
    return () => clearInterval(interval);
  }, [loadConversations]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  };

  const timeAgo = (dateStr: string) => {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'الآن';
    if (mins < 60) return `${mins} د`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} س`;
    return `${Math.floor(hours / 24)} ي`;
  };

  const renderConversation = ({ item }: { item: Conversation }) => (
    <TouchableOpacity
      testID={`conversation-${item.userId}`}
      style={styles.convItem}
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.userId, name: item.userName } })}
      activeOpacity={0.7}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{item.userName.charAt(0)}</Text>
      </View>
      <View style={styles.convInfo}>
        <View style={styles.convTop}>
          <Text style={styles.convName}>{item.userName}</Text>
          <Text style={styles.convTime}>{timeAgo(item.lastTimestamp)}</Text>
        </View>
        <View style={styles.convBottom}>
          <Text style={styles.convMessage} numberOfLines={1}>{item.lastMessage}</Text>
          {item.unreadCount > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.unreadCount}</Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe} testID="messages-screen">
      <View style={styles.header}>
        <Text style={styles.headerTitle}>الرسائل</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={item => item.userId}
          renderItem={renderConversation}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-ellipses-outline" size={56} color={Colors.primaryLight} />
              <Text style={styles.emptyTitle}>لا توجد رسائل</Text>
              <Text style={styles.emptyText}>تواصل مع مقدمي الخدمات من جدار الصمت</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { backgroundColor: Colors.surface, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: 24, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { paddingVertical: 8 },
  convItem: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.borderLight, gap: 12 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 20, fontWeight: '700', color: Colors.primary },
  convInfo: { flex: 1 },
  convTop: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  convName: { fontSize: 16, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  convTime: { fontSize: 12, color: Colors.textLight },
  convBottom: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  convMessage: { fontSize: 14, color: Colors.textMuted, flex: 1, textAlign: 'right', writingDirection: 'rtl' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { fontSize: 11, fontWeight: '700', color: '#FFF' },
  emptyState: { alignItems: 'center', paddingTop: 100 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: Colors.text, marginTop: 16, writingDirection: 'rtl' },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 8, writingDirection: 'rtl' },
});
