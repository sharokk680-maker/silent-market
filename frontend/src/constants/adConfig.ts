// ==========================================
// Google AdMob Configuration - Silent Market
// ==========================================

import { Platform } from 'react-native';

// TEST Ad Unit IDs (Google's official test IDs - safe for development)
const TEST_BANNER_ANDROID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_BANNER_IOS = 'ca-app-pub-3940256099942544/2934735716';
const TEST_INTERSTITIAL_ANDROID = 'ca-app-pub-3940256099942544/1033173712';
const TEST_INTERSTITIAL_IOS = 'ca-app-pub-3940256099942544/4411468910';

// ==========================================
// YOUR REAL AD UNIT IDs:
// ==========================================
const REAL_BANNER_ANDROID = 'ca-app-pub-6477118863613720/8936233072';
const REAL_BANNER_IOS = '';
const REAL_INTERSTITIAL_ANDROID = 'ca-app-pub-6477118863613720/9857386328';
const REAL_INTERSTITIAL_IOS = '';

// Use real IDs if available, otherwise fallback to test IDs
const isProduction = true; // نضعها True لتفعيل الإعلانات الحقيقية في النسخة النهائية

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
                                