import { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Modal, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { REGIONS, ALL_CITIES, getNeighborhoods } from '../../src/constants/cities';
import { apiGet } from '../../src/utils/api';
import { Ionicons } from '@expo/vector-icons';
import { AdBanner, InlineAd } from '../../src/components/Ads';

type Service = {
  id: string; userId: string; userName: string; title: string;
  description: string; price: number | null; city: string;
  neighborhood: string; createdAt: string; isPremiumUser: boolean;
};

export default function HomeScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedNeighborhood, setSelectedNeighborhood] = useState('');
  const [showCityFilter, setShowCityFilter] = useState(false);

  const neighborhoods = getNeighborhoods(selectedCity);

  const loadServices = useCallback(async () => {
    try {
      let path = '/services?limit=20';
      if (selectedCity) path += `&city=${encodeURIComponent(selectedCity)}`;
      if (selectedNeighborhood) path += `&neighborhood=${encodeURIComponent(selectedNeighborhood)}`;
      const data = await apiGet(path, token);
      setServices(data.services || []);
    } catch (e) {
      console.log('Failed to load services:', e);
    }
  }, [token, selectedCity, selectedNeighborhood]);

  useEffect(() => {
    loadServices().finally(() => setLoading(false));
  }, [loadServices]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadServices();
    setRefreshing(false);
  };

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const hours = Math.floor(diff / 3600000);
    if (hours < 1) return 'الآن';
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.floor(hours / 24);
    return `منذ ${days} يوم`;
  };

  const renderService = ({ item }: { item: Service }) => (
    <TouchableOpacity testID={`service-card-${item.id}`} style={styles.card} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.userId, name: item.userName } })} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <View style={styles.cardUserRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{item.userName.charAt(0)}</Text>
          </View>
          <View style={styles.cardUserInfo}>
            <Text style={styles.cardUserName}>{item.userName}</Text>
            <Text style={styles.cardTime}>{timeAgo(item.createdAt)}</Text>
          </View>
        </View>
        <TouchableOpacity testID={`gratitude-btn-${item.id}`} style={styles.gratitudeBtn} onPress={() => router.push({ pathname: '/gratitude', params: { id: item.userId, name: item.userName, serviceId: item.id } })}>
          <Text style={styles.gratitudeBtnText}>💚 شكر</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.cardTitle}>{item.title}</Text>
      <Text style={styles.cardDesc} numberOfLines={2}>{item.description}</Text>
      <View style={styles.cardFooter}>
        <View style={styles.locationRow}>
          <Ionicons name="location-outline" size={14} color={Colors.textMuted} />
          <Text style={styles.locationText}>{item.city} - {item.neighborhood}</Text>
        </View>
        {item.price != null && (
          <View style={styles.priceTag}>
            <Text style={styles.priceText}>{item.price} درهم</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safe} testID="home-screen">
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.headerTitle}>جدار الصمت</Text>
            <Text style={styles.headerSub}>خدمات بلا ضجيج</Text>
          </View>
          <TouchableOpacity testID="refresh-btn" onPress={onRefresh} style={styles.refreshBtn}>
            <Ionicons name="refresh" size={22} color={Colors.primary} />
          </TouchableOpacity>
        </View>

        <View style={styles.filterRow}>
          <TouchableOpacity testID="city-filter-btn" style={[styles.filterChip, selectedCity ? styles.filterActive : null]} onPress={() => setShowCityFilter(true)}>
            <Ionicons name="location" size={14} color={selectedCity ? '#FFF' : Colors.primary} />
            <Text style={[styles.filterText, selectedCity && styles.filterTextActive]}>{selectedCity || 'كل المدن'}</Text>
          </TouchableOpacity>
          {selectedCity && neighborhoods.length > 0 && (
            <TouchableOpacity testID="neighborhood-filter-btn" style={[styles.filterChip, selectedNeighborhood ? styles.filterActive : null]}
              onPress={() => {
                const idx = neighborhoods.indexOf(selectedNeighborhood);
                const next = idx + 1 < neighborhoods.length ? neighborhoods[idx + 1] : '';
                setSelectedNeighborhood(next);
              }}>
              <Text style={[styles.filterText, selectedNeighborhood && styles.filterTextActive]}>{selectedNeighborhood || 'كل الأحياء'}</Text>
            </TouchableOpacity>
          )}
          {(selectedCity || selectedNeighborhood) && (
            <TouchableOpacity testID="clear-filter-btn" onPress={() => { setSelectedCity(''); setSelectedNeighborhood(''); }}>
              <Ionicons name="close-circle" size={22} color={Colors.danger} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={Colors.primary} /></View>
      ) : (
        <FlatList
          data={services}
          keyExtractor={item => item.id}
          renderItem={({ item, index }) => (
            <>
              {renderService({ item })}
              {(index + 1) % 3 === 0 && <InlineAd />}
            </>
          )}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="leaf-outline" size={56} color={Colors.primaryLight} />
              <Text style={styles.emptyTitle}>هدوء تام</Text>
              <Text style={styles.emptyText}>لا توجد خدمات حالياً في هذه المنطقة</Text>
            </View>
          }
        />
      )}

      <AdBanner />

      <TouchableOpacity testID="add-service-fab" style={styles.fab} onPress={() => router.push('/add-service')}>
        <Ionicons name="add" size={30} color="#FFF" />
      </TouchableOpacity>

      <TouchableOpacity testID="emergency-fab" style={styles.emergencyFab} onPress={() => router.push('/emergency')}>
        <Ionicons name="warning" size={24} color="#FFF" />
        <Text style={styles.emergencyFabText}>طوارئ</Text>
      </TouchableOpacity>

      <Modal visible={showCityFilter} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>اختر المدينة</Text>
              <TouchableOpacity testID="close-city-filter" onPress={() => setShowCityFilter(false)}><Ionicons name="close" size={24} color={Colors.text} /></TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 400 }}>
              <TouchableOpacity style={styles.pickerItem} onPress={() => { setSelectedCity(''); setSelectedNeighborhood(''); setShowCityFilter(false); }}>
                <Text style={[styles.pickerItemText, { fontWeight: '700', color: Colors.primary }]}>كل المدن</Text>
              </TouchableOpacity>
              {REGIONS.map(region => (
                <View key={region.name}>
                  <View style={{ backgroundColor: Colors.primaryLight, paddingHorizontal: 20, paddingVertical: 10 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: Colors.primary, textAlign: 'right', writingDirection: 'rtl' }}>{region.name}</Text>
                  </View>
                  {region.cities.map(c => (
                    <TouchableOpacity key={c.name} style={styles.pickerItem} onPress={() => { setSelectedCity(c.name); setSelectedNeighborhood(''); setShowCityFilter(false); }}>
                      <Text style={styles.pickerItemText}>{c.name}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  header: { backgroundColor: Colors.surface, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTop: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  headerTitle: { fontSize: 24, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  headerSub: { fontSize: 13, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', marginTop: 2 },
  refreshBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  filterRow: { flexDirection: 'row-reverse', alignItems: 'center', marginTop: 12, gap: 8 },
  filterChip: { flexDirection: 'row-reverse', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: Colors.primaryLight, gap: 6 },
  filterActive: { backgroundColor: Colors.primary },
  filterText: { fontSize: 13, color: Colors.primary, fontWeight: '500', writingDirection: 'rtl' },
  filterTextActive: { color: '#FFF' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: 16, paddingBottom: 80 },
  card: { backgroundColor: Colors.surface, borderRadius: 16, padding: 18, marginBottom: 14, borderWidth: 1, borderColor: Colors.borderLight, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardUserRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 16, fontWeight: '700', color: Colors.primary },
  cardUserInfo: {},
  cardUserName: { fontSize: 14, fontWeight: '600', color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  cardTime: { fontSize: 11, color: Colors.textLight, textAlign: 'right', marginTop: 2 },
  gratitudeBtn: { backgroundColor: '#E8F5E9', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  gratitudeBtnText: { fontSize: 13, fontWeight: '600', color: Colors.success },
  premiumBadge: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.secondary, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 6 },
  cardDesc: { fontSize: 14, color: Colors.textMuted, textAlign: 'right', writingDirection: 'rtl', lineHeight: 22, marginBottom: 12 },
  cardFooter: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center' },
  locationRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 4 },
  locationText: { fontSize: 12, color: Colors.textMuted, writingDirection: 'rtl' },
  priceTag: { backgroundColor: Colors.primaryLight, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  priceText: { fontSize: 13, fontWeight: '700', color: Colors.primary, writingDirection: 'rtl' },
  emptyState: { alignItems: 'center', paddingTop: 80 },
  emptyTitle: { fontSize: 20, fontWeight: '600', color: Colors.text, marginTop: 16, writingDirection: 'rtl' },
  emptyText: { fontSize: 14, color: Colors.textMuted, marginTop: 8, writingDirection: 'rtl' },
  fab: { position: 'absolute', bottom: 24, left: 24, width: 60, height: 60, borderRadius: 30, backgroundColor: Colors.secondary, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.secondary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },
  emergencyFab: { position: 'absolute', bottom: 24, right: 24, flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#D32F2F', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 28, gap: 6, shadowColor: '#D32F2F', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 8, elevation: 6 },
  emergencyFabText: { fontSize: 14, fontWeight: '700', color: '#FFF', writingDirection: 'rtl' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '60%', paddingBottom: 32 },
  modalHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 18, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  pickerItem: { paddingVertical: 16, paddingHorizontal: 24, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  pickerItemText: { fontSize: 16, color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
});
