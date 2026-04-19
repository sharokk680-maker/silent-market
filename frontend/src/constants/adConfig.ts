import { Platform } from 'react-native';

// ==========================================
// Google AdMob Configuration
// ==========================================
// Replace these TEST IDs with your REAL AdMob IDs before publishing
// 
// To get your real IDs:
// 1. Go to https://admob.google.com
// 2. Create ad units for your app
// 3. Replace the IDs below
// ==========================================

// TEST Ad Unit IDs (Google's official test IDs - safe for development)
const TEST_BANNER_ANDROID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_BANNER_IOS = 'ca-app-pub-3940256099942544/2934735716';
const TEST_INTERSTITIAL_ANDROID = 'ca-app-pub-3940256099942544/1033173712';
const TEST_INTERSTITIAL_IOS = 'ca-app-pub-3940256099942544/4411468910';

// ==========================================
// PUT YOUR REAL AD UNIT IDs HERE:
// ==========================================
const REAL_BANNER_ANDROID = '';  // e.g. 'ca-app-pub-XXXXXXXX/XXXXXXXX'
const REAL_BANNER_IOS = '';
const REAL_INTERSTITIAL_ANDROID = '';  // e.g. 'ca-app-pub-XXXXXXXX/XXXXXXXX'
const REAL_INTERSTITIAL_IOS = '';

// Use real IDs if available, otherwise fallback to test IDs
const isProduction = !__DEV__;

export const AD_UNIT_IDS = {
  banner: Platform.select({
    android: (isProduction && REAL_BANNER_ANDROID) || TEST_BANNER_ANDROID,
    ios: (isProduction && REAL_BANNER_IOS) || TEST_BANNER_IOS,
    default: TEST_BANNER_ANDROID,
  }) as string,
  interstitial: Platform.select({
    android: (isProduction && REAL_INTERSTITIAL_ANDROID) || TEST_INTERSTITIAL_ANDROID,
    ios: (isProduction && REAL_INTERSTITIAL_IOS) || TEST_INTERSTITIAL_IOS,
    default: TEST_INTERSTITIAL_ANDROID,
  }) as string,
};

// Also update the App ID in app.json:
// android: "ca-app-pub-XXXXXXXX~XXXXXXXX"
// ios: "ca-app-pub-XXXXXXXX~XXXXXXXX"
