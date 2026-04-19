import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../constants/colors';

// ==========================================
// AD COMPONENTS
// ==========================================
// These show placeholder ads in web/development mode.
// Real AdMob ads will show in production builds (APK/AAB).
//
// To enable real ads:
// 1. Build with: npx eas build --platform android
// 2. Replace test IDs in src/constants/adConfig.ts
// 3. Replace App IDs in app.json plugin config
// ==========================================

// ==================== BANNER AD ====================
export function AdBanner() {
  return (
    <View style={styles.bannerPlaceholder} testID="ad-banner">
      <View style={styles.adTag}><Text style={styles.adTagText}>Ad</Text></View>
      <Text style={styles.bannerText}>إعلان - Advertisement</Text>
    </View>
  );
}

// ==================== INLINE AD (between list items) ====================
export function InlineAd() {
  return (
    <View style={styles.inlinePlaceholder} testID="inline-ad">
      <View style={styles.adTag}><Text style={styles.adTagText}>إعلان</Text></View>
      <Text style={styles.inlineText}>مساحة إعلانية</Text>
    </View>
  );
}

// ==================== INTERSTITIAL AD ====================
// Pre-load interstitial ad (no-op in web/dev mode)
export function loadInterstitialAd() {
  // Real implementation will load from AdMob in production
}

// Show interstitial ad (no-op in web/dev mode)
export function showInterstitialAd(): boolean {
  // Real implementation will show AdMob interstitial in production
  return false;
}

const styles = StyleSheet.create({
  bannerPlaceholder: {
    height: 56,
    backgroundColor: '#F0F0F0',
    alignItems: 'center',
    justifyContent: 'center',
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    flexDirection: 'row',
    gap: 8,
  },
  bannerText: {
    fontSize: 12,
    color: Colors.textLight,
  },
  adTag: {
    backgroundColor: Colors.textLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  adTagText: {
    fontSize: 9,
    color: '#FFF',
    fontWeight: '700',
  },
  inlinePlaceholder: {
    height: 80,
    backgroundColor: '#FAFAFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderStyle: 'dashed',
    gap: 6,
  },
  inlineText: {
    fontSize: 12,
    color: Colors.textLight,
  },
});
