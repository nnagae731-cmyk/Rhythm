const WIDGET_PLUGIN = './plugins/with-rhythm-widget';
const TOGGLE_PLUGIN = './plugins/with-rhythm-widget-toggle';
const GOOGLE_ADS_PLUGIN = 'react-native-google-mobile-ads';
const staticConfig = require('./app.json').expo;
const staticAdsPlugin = Array.isArray(staticConfig.plugins)
  ? staticConfig.plugins.find((plugin) => (Array.isArray(plugin) ? plugin[0] : plugin) === GOOGLE_ADS_PLUGIN)
  : undefined;
const staticIosAppId = Array.isArray(staticAdsPlugin) && typeof staticAdsPlugin[1]?.iosAppId === 'string'
  ? staticAdsPlugin[1].iosAppId
  : undefined;

function isWidgetEnabled() {
  const value = String(process.env.RHYTHM_ENABLE_WIDGET ?? '').trim().toLowerCase();
  return !['0', 'false', 'off', 'no'].includes(value);
}

const adsEnvironment = process.env.RHYTHM_ADS_ENV
  || process.env.EXPO_PUBLIC_RHYTHM_ADS_ENV
  || (process.env.EAS_BUILD_PROFILE === 'production' ? 'production' : 'development');
const isProductionAds = adsEnvironment === 'production';
// The checked-in app config is the Production iOS App ID. Development never
// reads it: the plugin below deliberately injects Google's official test App
// IDs unless the build profile explicitly opts into production ads.
const iosAppId = process.env.RHYTHM_ADMOB_IOS_APP_ID || process.env.EXPO_PUBLIC_RHYTHM_ADMOB_IOS_APP_ID || (isProductionAds ? staticIosAppId : undefined);
const androidAppId = process.env.RHYTHM_ADMOB_ANDROID_APP_ID || process.env.EXPO_PUBLIC_RHYTHM_ADMOB_ANDROID_APP_ID;
const bannerUnitId = process.env.EXPO_PUBLIC_RHYTHM_BANNER_AD_UNIT_ID;
const rewardedUnitId = process.env.EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID;

if (isProductionAds && (!iosAppId || !bannerUnitId || !rewardedUnitId)) {
  throw new Error('Production AdMob is not configured. Set EXPO_PUBLIC_RHYTHM_BANNER_AD_UNIT_ID and EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID before building the production profile.');
}

function adsPluginConfig() {
  if (!isProductionAds) {
    return {
      delayAppMeasurementInit: true,
      iosAppId: 'ca-app-pub-3940256099942544~1458002511',
      androidAppId: 'ca-app-pub-3940256099942544~3347511713',
    };
  }
  return {
    delayAppMeasurementInit: true,
    iosAppId,
    ...(androidAppId ? { androidAppId } : {}),
  };
}

module.exports = ({ config }) => {
  const baseConfig = config ?? staticConfig;
  const existingPlugins = Array.isArray(baseConfig.plugins) ? baseConfig.plugins : [];
  const plugins = [];
  let hasAdsPlugin = false;
  existingPlugins.forEach((plugin) => {
    const name = Array.isArray(plugin) ? plugin[0] : plugin;
    if (name === WIDGET_PLUGIN || name === TOGGLE_PLUGIN) return;
    if (name === GOOGLE_ADS_PLUGIN) {
      if (!hasAdsPlugin) {
        plugins.push([GOOGLE_ADS_PLUGIN, adsPluginConfig()]);
        hasAdsPlugin = true;
      }
      return;
    }
    plugins.push(plugin);
  });
  if (!hasAdsPlugin) plugins.push([GOOGLE_ADS_PLUGIN, adsPluginConfig()]);
  if (isWidgetEnabled()) plugins.push(WIDGET_PLUGIN);
  plugins.push(TOGGLE_PLUGIN);
  plugins.push('./plugins/with-rhythm-icloud-kvs');
  plugins.push('./plugins/with-rhythm-family');

  return {
    ...baseConfig,
    plugins,
  };
};
