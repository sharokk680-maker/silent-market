import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { Ionicons } from '@expo/vector-icons';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    Alert.alert('تسجيل الخروج', 'هل أنت متأكد؟', [
      { text: 'إلغاء', style: 'cancel' },
      { text: 'خروج', style: 'destructive', onPress: async () => { await logout(); router.replace('/(auth)/login'); } },
    ]);
  };

  const MenuItem = ({ icon, label, onPress, testId, badge }: any) => (
    <TouchableOpacity testID={testId} style={styles.menuItem} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.menuLeft}>
        <Ionicons name="chevron-back" size={20} color={Colors.textMuted} />
        {badge && <View style={styles.menuBadge}><Text style={styles.menuBadgeText}>{badge}</Text></View>}
      </View>
      <View style={styles.menuRight}>
        <Text style={styles.menuLabel}>{label}</Text>
        <View style={styles.menuIcon}><Ionicons name={icon} size={22} color={Colors.primary} /></View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe} testID="profile-screen">
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.profileHeader}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarText}>{user?.name?.charAt(0) || '؟'}</Text>
          </View>
          <Text style={styles.userName}>{user?.name}</Text>
          <Text style={styles.userEmail}>{user?.email}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location" size={16} color={Colors.textMuted} />
            <Text style={styles.locationText}>{user?.city} - {user?.neighborhood}</Text>
          </View>
          {user?.isPremium ? (
            <View style={styles.premiumTag}>
              <Ionicons name="star" size={14} color="#FFF" />
              <Text style={styles.premiumText}>Premium</Text>
            </View>
          ) : (
            <View style={styles.freeTag}>
              <Text style={styles.freeText}>حساب مجاني</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>الحساب</Text>
          <MenuItem icon="diamond-outline" label="إدارة الاشتراك" onPress={() => router.push('/subscription')} testId="subscription-menu-btn" badge={!user?.isPremium ? 'ترقية' : null} />
          <MenuItem icon="people-outline" label="إحالة الأصدقاء" onPress={() => router.push('/referral')} testId="referral-menu-btn" />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>معلومات</Text>
          <MenuItem icon="shield-checkmark-outline" label="سياسة الخصوصية" onPress={() => {}} testId="privacy-menu-btn" />
          <MenuItem icon="document-text-outline" label="شروط الخدمة" onPress={() => {}} testId="terms-menu-btn" />
        </View>

        <TouchableOpacity testID="logout-btn" style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={22} color={Colors.danger} />
          <Text style={styles.logoutText}>تسجيل الخروج</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Silent Market v1.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: 32 },
  profileHeader: { backgroundColor: Colors.surface, alignItems: 'center', paddingVertical: 28, borderBottomWidth: 1, borderBottomColor: Colors.border },
  avatarLarge: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  avatarText: { fontSize: 32, fontWeight: '700', color: Colors.primary },
  userName: { fontSize: 22, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  userEmail: { fontSize: 14, color: Colors.textMuted, marginTop: 4 },
  locationRow: { flexDirection: 'row-reverse', alignItems: 'center', marginTop: 8, gap: 4 },
  locationText: { fontSize: 13, color: Colors.textMuted, writingDirection: 'rtl' },
  premiumTag: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.secondary, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, marginTop: 12, gap: 6 },
  premiumText: { fontSize: 13, fontWeight: '700', color: '#FFF' },
  freeTag: { backgroundColor: Colors.border, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 14, marginTop: 12 },
  freeText: { fontSize: 13, color: Colors.textMuted, fontWeight: '500', writingDirection: 'rtl' },
  section: { marginTop: 24, backgroundColor: Colors.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: Colors.border },
  sectionTitle: { fontSize: 14, fontWeight: '600', color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  menuItem: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  menuRight: { flexDirection: 'row-reverse', alignItems: 'center', gap: 12 },
  menuIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { fontSize: 16, color: Colors.text, writingDirection: 'rtl' },
  menuLeft: { flexDirection: 'row-reverse', alignItems: 'center', gap: 8 },
  menuBadge: { backgroundColor: Colors.secondary, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  menuBadgeText: { fontSize: 11, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
  logoutBtn: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', marginTop: 32, gap: 8, padding: 16 },
  logoutText: { fontSize: 16, color: Colors.danger, fontWeight: '600', writingDirection: 'rtl' },
  version: { textAlign: 'center', fontSize: 12, color: Colors.textLight, marginTop: 16 },
});
