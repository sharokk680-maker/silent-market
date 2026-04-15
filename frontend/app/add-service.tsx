import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { Colors } from '../src/constants/colors';
import { apiPost } from '../src/utils/api';
import { Ionicons } from '@expo/vector-icons';

export default function AddServiceScreen() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      setError('يرجى ملء العنوان والوصف');
      return;
    }
    if (!user?.isPremium && user?.role !== 'admin') {
      Alert.alert('اشتراك مطلوب', 'يجب الاشتراك في Premium لنشر الخدمات', [
        { text: 'إلغاء', style: 'cancel' },
        { text: 'اشتراك', onPress: () => { router.back(); router.push('/subscription'); } },
      ]);
      return;
    }
    setError('');
    setLoading(true);
    try {
      await apiPost('/services', {
        title: title.trim(),
        description: description.trim(),
        price: price ? parseFloat(price) : null,
      }, token);
      Alert.alert('تم النشر', 'تم نشر خدمتك بنجاح في جدار الصمت', [{ text: 'حسناً', onPress: () => router.back() }]);
    } catch (e: any) {
      setError(e.message || 'فشل نشر الخدمة');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} testID="add-service-screen">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <View style={styles.header}>
          <TouchableOpacity testID="close-add-service" onPress={() => router.back()} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={Colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>نشر خدمة جديدة</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          {error ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={18} color={Colors.danger} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {!user?.isPremium && user?.role !== 'admin' && (
            <View style={styles.premiumNotice}>
              <Ionicons name="star" size={20} color={Colors.secondary} />
              <Text style={styles.premiumNoticeText}>تحتاج اشتراك Premium لنشر الخدمات</Text>
            </View>
          )}

          <Text style={styles.label}>عنوان الخدمة *</Text>
          <TextInput testID="service-title-input" style={styles.input} placeholder="مثال: كهربائي لمنزل في عين السبع" placeholderTextColor={Colors.textLight} value={title} onChangeText={setTitle} textAlign="right" writingDirection="rtl" />

          <Text style={styles.label}>وصف الخدمة *</Text>
          <TextInput testID="service-description-input" style={[styles.input, styles.textArea]} placeholder="اشرح تفاصيل الخدمة التي تقدمها أو تحتاجها..." placeholderTextColor={Colors.textLight} value={description} onChangeText={setDescription} multiline numberOfLines={4} textAlignVertical="top" textAlign="right" writingDirection="rtl" />

          <Text style={styles.label}>السعر (درهم) - اختياري</Text>
          <TextInput testID="service-price-input" style={styles.input} placeholder="مثال: 150" placeholderTextColor={Colors.textLight} value={price} onChangeText={setPrice} keyboardType="numeric" textAlign="right" writingDirection="rtl" />

          <View style={styles.locationInfo}>
            <Ionicons name="location" size={18} color={Colors.primary} />
            <Text style={styles.locationText}>سيتم نشر الخدمة في: {user?.city} - {user?.neighborhood}</Text>
          </View>

          <TouchableOpacity testID="submit-service-btn" style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFF" /> : (
              <View style={styles.submitRow}>
                <Ionicons name="paper-plane" size={20} color="#FFF" />
                <Text style={styles.submitText}>نشر الخدمة</Text>
              </View>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Colors.surface, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Colors.border },
  closeBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: Colors.text, writingDirection: 'rtl' },
  form: { padding: 20, paddingBottom: 40 },
  errorBox: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#FFEBEE', padding: 12, borderRadius: 12, marginBottom: 16, gap: 8 },
  errorText: { color: Colors.danger, fontSize: 14, writingDirection: 'rtl', flex: 1, textAlign: 'right' },
  premiumNotice: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#FFF8E1', padding: 14, borderRadius: 12, marginBottom: 20, gap: 10 },
  premiumNoticeText: { fontSize: 14, color: '#F57F17', writingDirection: 'rtl', flex: 1, textAlign: 'right' },
  label: { fontSize: 15, fontWeight: '600', color: Colors.text, textAlign: 'right', writingDirection: 'rtl', marginBottom: 8, marginTop: 4 },
  input: { backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, color: Colors.text, marginBottom: 16, writingDirection: 'rtl', textAlign: 'right' },
  textArea: { height: 120, paddingTop: 14 },
  locationInfo: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.primaryLight, padding: 14, borderRadius: 12, marginBottom: 24, gap: 8 },
  locationText: { fontSize: 14, color: Colors.primary, writingDirection: 'rtl', flex: 1, textAlign: 'right' },
  submitBtn: { backgroundColor: Colors.primary, borderRadius: 14, height: 54, alignItems: 'center', justifyContent: 'center', shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  submitRow: { flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  submitText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
});
