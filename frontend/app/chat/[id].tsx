import { useState, useEffect, useRef } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, FlatList, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { apiGet, apiPost } from '../../src/utils/api';
import { Ionicons } from '@expo/vector-icons';
import { loadInterstitialAd, showInterstitialAd } from '../../src/components/Ads';

type Message = {
  id: string; fromUserId: string; toUserId: string;
  text: string; timestamp: string; isRead: boolean;
};

export default function ChatScreen() {
  const { id: partnerId, name: partnerName } = useLocalSearchParams<{ id: string; name: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const loadMessages = async () => {
    try {
      const data = await apiGet(`/messages/${partnerId}`, token);
      setMessages(data.messages || []);
    } catch (e) {
      console.log('Failed to load messages:', e);
    }
  };

  useEffect(() => {
    // Show interstitial ad when opening chat
    showInterstitialAd();
    // Pre-load next interstitial
    loadInterstitialAd();

    loadMessages().finally(() => setLoading(false));
    const interval = setInterval(loadMessages, 5000);
    return () => clearInterval(interval);
  }, [partnerId, token]);

  const handleSend = async () => {
    if (!newMessage.trim()) return;
    setSending(true);
    try {
      const data = await apiPost('/messages', { toUserId: partnerId, text: newMessage.trim() }, token);
      setMessages(prev => [...prev, data.message]);
      setNewMessage('');
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e: any) {
      alert(e.message || 'فشل إرسال الرسالة');
    } finally {
      setSending(false);
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const renderMessage = ({ item }: { item: Message }) => {
    const isMine = item.fromUserId === user?.id;
    return (
      <View style={[styles.msgRow, isMine ? styles.msgRowMine : styles.msgRowOther]}>
        <View style={[styles.msgBubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
          <Text style={[styles.msgText, isMine ? styles.msgTextMine : styles.msgTextOther]}>{item.text}</Text>
          <Text style={[styles.msgTime, isMine ? styles.msgTimeMine : styles.msgTimeOther]}>{formatTime(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} testID="chat-screen">
      <View style={styles.header}>
        <TouchableOpacity testID="chat-back-btn" onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-forward" size={24} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerInfo}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>{(partnerName || '؟').charAt(0)}</Text>
          </View>
          <Text style={styles.headerName}>{partnerName || 'مستخدم'}</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex} keyboardVerticalOffset={0}>
        {loading ? (
          <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={item => item.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.msgList}
            onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Ionicons name="chatbubble-outline" size={48} color={Colors.primaryLight} />
                <Text style={styles.emptyText}>ابدأ المحادثة</Text>
              </View>
            }
          />
        )}

        <View style={styles.inputBar}>
          <TouchableOpacity testID="send-message-btn" style={[styles.sendBtn, !newMessage.trim() && styles.sendBtnDisabled]} onPress={handleSend} disabled={sending || !newMessage.trim()}>
            {sending ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="send" size={20} color="#FFF" />}
          </TouchableOpacity>
          <TextInput
            testID="message-input"
            style={styles.msgInput}
            placeholder="اكتب رسالة..."
            placeholderTextColor={Colors.textLight}
            value={newMessage}
            onChangeText={setNewMessage}
            textAlign="right"
            writingDirection="rtl"
            multiline
            maxLength={500}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerInfo: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  headerAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  headerAvatarText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  headerName: { fontSize: 17, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  msgList: { padding: 16, paddingBottom: 8, flexGrow: 1 },
  msgRow: { marginBottom: 8 },
  msgRowMine: { alignItems: 'flex-start' },
  msgRowOther: { alignItems: 'flex-end' },
  msgBubble: { maxWidth: '75%', padding: 12, borderRadius: 18 },
  bubbleMine: { backgroundColor: Colors.primary, borderBottomLeftRadius: 4 },
  bubbleOther: { backgroundColor: Colors.surface, borderBottomRightRadius: 4, borderWidth: 1, borderColor: Colors.border },
  msgText: { fontSize: 15, lineHeight: 22, writingDirection: 'rtl', textAlign: 'right' },
  msgTextMine: { color: '#FFF' },
  msgTextOther: { color: Colors.text },
  msgTime: { fontSize: 10, marginTop: 4 },
  msgTimeMine: { color: 'rgba(255,255,255,0.7)', textAlign: 'left' },
  msgTimeOther: { color: Colors.textLight, textAlign: 'right' },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyText: { fontSize: 16, color: Colors.textMuted, marginTop: 12, writingDirection: 'rtl' },
  inputBar: { flexDirection: 'row-reverse', alignItems: 'flex-end', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: Colors.surface, borderTopWidth: 1, borderTopColor: Colors.border, gap: 8 },
  msgInput: { flex: 1, backgroundColor: Colors.background, borderRadius: 22, paddingHorizontal: 18, paddingVertical: 10, fontSize: 15, color: Colors.text, maxHeight: 100, writingDirection: 'rtl', textAlign: 'right' },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: Colors.textLight },
});
