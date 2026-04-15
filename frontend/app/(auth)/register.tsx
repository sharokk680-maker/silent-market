import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Modal, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { Colors } from '../../src/constants/colors';
import { REGIONS, getNeighborhoods } from '../../src/constants/cities';
import { Ionicons } from '@expo/vector-icons';

export default function RegisterScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedRegion, setSelectedRegion] = useState('');
  const [city, setCity] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showRegionPicker, setShowRegionPicker] = useState(false);
  const [showCityPicker, setShowCityPicker] = useState(false);
  const [showNeighborhoodPicker, setShowNeighborhoodPicker] = useState(false);
  const { register } = useAuth();
  const router = useRouter();

  const regionData = REGIONS.find(r => r.name === selectedRegion);
  const regionCities = regionData?.cities || [];
  const neighborhoods = getNeighborhoods(city);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim() || !city || !neighborhood) {
      setError('يرجى ملء جميع الحقول المطلوبة');
      return;
    }
    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, phone, city, neighborhood, referralCode: referralCode.trim() });
      router.replace('/(tabs)/home');
    } catch (e: any) {
      setError(e.message || 'فشل إنشاء الحساب');
    } finally {
      setLoading(false);
    }
  };

  const PickerModal = ({ visible, onClose, data, onSelect, title }: any) => (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <TouchableOpacity testID="close-picker-btn" onPress={onClose}><Ionicons name="close" size={24} color={Colors.text} /></TouchableOpacity>
          </View>
          <FlatList
            data={data}
            keyExtractor={(item: string) => item}
            renderItem={({ item }: { item: string }) => (
              <TouchableOpacity testID={`picker-item-${item}`} style={styles.pickerItem} onPress={() => { onSelect(item); onClose(); }}>
                <Text style={styles.pickerItemText}>{item}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <TouchableOpacity testID="back-to-login-btn" onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="arrow-forward" size={24} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>إنشاء حساب جديد</Text>
            <Text style={styles.headerSub}>انضم إلى مجتمع الجيران</Text>
          </View>

          <View style={styles.form}>
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color={Colors.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Ionicons name="person-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
              <TextInput testID="register-name-input" style={styles.input} placeholder="الاسم الكامل *" placeholderTextColor={Colors.textLight} value={name} onChangeText={setName} textAlign="right" writingDirection="rtl" />
            </View>

            <View style={styles.inputGroup}>
              <Ionicons name="mail-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
              <TextInput testID="register-email-input" style={styles.input} placeholder="البريد الإلكتروني *" placeholderTextColor={Colors.textLight} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" textAlign="right" writingDirection="rtl" />
            </View>

            <View style={styles.inputGroup}>
              <Ionicons name="lock-closed-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
              <TextInput testID="register-password-input" style={styles.input} placeholder="كلمة المرور * (6 أحرف على الأقل)" placeholderTextColor={Colors.textLight} value={password} onChangeText={setPassword} secureTextEntry textAlign="right" writingDirection="rtl" />
            </View>

            <View style={styles.inputGroup}>
              <Ionicons name="call-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
              <TextInput testID="register-phone-input" style={styles.input} placeholder="رقم الهاتف (اختياري)" placeholderTextColor={Colors.textLight} value={phone} onChangeText={setPhone} keyboardType="phone-pad" textAlign="right" writingDirection="rtl" />
            </View>

            <TouchableOpacity testID="region-picker-btn" style={styles.pickerBtn} onPress={() => setShowRegionPicker(true)}>
              <Ionicons name="map-outline" size={20} color={Colors.textMuted} />
              <Text style={[styles.pickerBtnText, !selectedRegion && { color: Colors.textLight }]}>{selectedRegion || 'اختر الجهة *'}</Text>
              <Ionicons name="chevron-down" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity testID="city-picker-btn" style={[styles.pickerBtn, !selectedRegion && styles.disabled]} onPress={() => selectedRegion && setShowCityPicker(true)} disabled={!selectedRegion}>
              <Ionicons name="location-outline" size={20} color={Colors.textMuted} />
              <Text style={[styles.pickerBtnText, !city && { color: Colors.textLight }]}>{city || 'اختر المدينة *'}</Text>
              <Ionicons name="chevron-down" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity testID="neighborhood-picker-btn" style={[styles.pickerBtn, !city && styles.disabled]} onPress={() => city && setShowNeighborhoodPicker(true)} disabled={!city}>
              <Ionicons name="home-outline" size={20} color={Colors.textMuted} />
              <Text style={[styles.pickerBtnText, !neighborhood && { color: Colors.textLight }]}>{neighborhood || 'اختر الحي *'}</Text>
              <Ionicons name="chevron-down" size={20} color={Colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.inputGroup}>
              <Ionicons name="gift-outline" size={20} color={Colors.textMuted} style={styles.inputIcon} />
              <TextInput testID="register-referral-input" style={styles.input} placeholder="كود الإحالة (اختياري)" placeholderTextColor={Colors.textLight} value={referralCode} onChangeText={setReferralCode} autoCapitalize="characters" textAlign="right" writingDirection="rtl" />
            </View>

            <TouchableOpacity testID="register-submit-btn" style={styles.registerBtn} onPress={handleRegister} disabled={loading}>
              {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.registerBtnText}>إنشاء الحساب</Text>}
            </TouchableOpacity>

            <TouchableOpacity testID="go-to-login-btn" style={styles.loginLink} onPress={() => router.back()}>
              <Text style={styles.loginText}>لديك حساب بالفعل؟ </Text>
              <Text style={styles.loginTextBold}>تسجيل الدخول</Text>
            </TouchableOpacity>
          </View>

          <PickerModal visible={showRegionPicker} onClose={() => setShowRegionPicker(false)} data={REGIONS.map(r => r.name)} onSelect={(r: string) => { setSelectedRegion(r); setCity(''); setNeighborhood(''); }} title="اختر الجهة" />
          <PickerModal visible={showCityPicker} onClose={() => setShowCityPicker(false)} data={regionCities.map(c => c.name)} onSelect={(c: string) => { setCity(c); setNeighborhood(''); }} title="اختر المدينة" />
          <PickerModal visible={showNeighborhoodPicker} onClose={() => setShowNeighborhoodPicker(false)} data={neighborhoods} onSelect={setNeighborhood} title="اختر الحي" />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.primary },
  flex: { flex: 1 },
  scroll: { flexGrow: 1 },
  header: { paddingTop: 20, paddingBottom: 28, paddingHorizontal: 24, backgroundColor: Colors.primary },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  headerTitle: { fontSize: 26, fontWeight: '700', color: '#FFF', textAlign: 'right', writingDirection: 'rtl' },
  headerSub: { fontSize: 14, color: 'rgba(255,255,255,0.7)', textAlign: 'right', marginTop: 4, writingDirection: 'rtl' },
  form: { flex: 1, backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 32 },
  errorBox: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: '#FFEBEE', padding: 12, borderRadius: 12, marginBottom: 16, gap: 8 },
  errorText: { color: Colors.danger, fontSize: 14, writingDirection: 'rtl', flex: 1, textAlign: 'right' },
  inputGroup: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 12, paddingHorizontal: 14, height: 52 },
  inputIcon: { marginLeft: 10 },
  input: { flex: 1, fontSize: 15, color: Colors.text, writingDirection: 'rtl', textAlign: 'right' },
  pickerBtn: { flexDirection: 'row-reverse', alignItems: 'center', backgroundColor: Colors.surface, borderRadius: 14, borderWidth: 1, borderColor: Colors.border, marginBottom: 12, paddingHorizontal: 14, height: 52, gap: 10 },
  pickerBtnText: { flex: 1, fontSize: 15, color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
  disabled: { opacity: 0.5 },
  registerBtn: { backgroundColor: Colors.primary, borderRadius: 14, height: 54, alignItems: 'center', justifyContent: 'center', marginTop: 8, shadowColor: Colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  registerBtnText: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  loginLink: { flexDirection: 'row-reverse', justifyContent: 'center', marginTop: 20, padding: 8 },
  loginText: { fontSize: 15, color: Colors.textMuted, writingDirection: 'rtl' },
  loginTextBold: { fontSize: 15, color: Colors.primary, fontWeight: '600', writingDirection: 'rtl' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: Colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '60%', paddingBottom: 32 },
  modalHeader: { flexDirection: 'row-reverse', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: Colors.border },
  modalTitle: { fontSize: 18, fontWeight: '600', color: Colors.text, writingDirection: 'rtl' },
  pickerItem: { paddingVertical: 16, paddingHorizontal: 24, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  pickerItemText: { fontSize: 16, color: Colors.text, textAlign: 'right', writingDirection: 'rtl' },
});
