const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const app = path.resolve(__dirname, '..');
const configure = require('../app.config');
const swift = fs.readFileSync(path.join(app, 'modules/rhythm-widget/ios/RhythmWidgetModule.swift'), 'utf8');
const helper = swift.slice(swift.indexOf('private func publishPhotoAtomically'), swift.indexOf('public func definition'));
const nativeCall = name => {
  const start = swift.indexOf(`AsyncFunction("${name}")`);
  const end = swift.indexOf('\n    AsyncFunction(', start + 1);
  return swift.slice(start, end < 0 ? swift.length : end);
};
const cleanEnv = extra => {
  const env = { ...process.env };
  ['RHYTHM_ADS_ENV','EXPO_PUBLIC_RHYTHM_ADS_ENV','EAS_BUILD_PROFILE','RHYTHM_ADMOB_IOS_APP_ID','EXPO_PUBLIC_RHYTHM_ADMOB_IOS_APP_ID','RHYTHM_ADMOB_ANDROID_APP_ID','EXPO_PUBLIC_RHYTHM_ADMOB_ANDROID_APP_ID'].forEach(key => delete env[key]);
  return { ...env, EXPO_PUBLIC_RHYTHM_BANNER_AD_UNIT_ID: 'qa-banner-not-requested', EXPO_PUBLIC_RHYTHM_REWARDED_AD_UNIT_ID: 'qa-reward-not-requested', ...extra };
};
describe('real Expo config introspection (no prebuild, Native compile or ad request)', () => {
  test.each([
    ['development-widget', { RHYTHM_ADS_ENV: 'development', EAS_BUILD_PROFILE: 'development-widget' }, 'ca-app-pub-3940256099942544~1458002511'],
    ['explicit production', { RHYTHM_ADS_ENV: 'production', RHYTHM_ADMOB_IOS_APP_ID: 'ca-app-pub-1111111111111111~2222222222' }, 'ca-app-pub-1111111111111111~2222222222'],
    ['EAS production fallback', { EAS_BUILD_PROFILE: 'production' }, require('../app.json').expo.plugins.find(p => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads')[1].iosAppId],
  ])('%s generates measurement delay while retaining App ID and existing iOS settings', (_label, env, expectedId) => {
    const beforeIos = fs.existsSync(path.join(app, 'ios')), beforeAndroid = fs.existsSync(path.join(app, 'android'));
    const result = spawnSync(process.execPath, ['node_modules/expo/bin/cli', 'config', '--type', 'introspect', '--json'], { cwd: app, env: cleanEnv(env), encoding: 'utf8', timeout: 45_000, maxBuffer: 8 * 1024 * 1024, windowsHide: true });
    expect(result.error).toBeUndefined(); expect(result.status).toBe(0);
    const config = JSON.parse(result.stdout), info = config.ios.infoPlist;
    expect(info.GADDelayAppMeasurementInit).toBe(true); expect(info.GADApplicationIdentifier).toBe(expectedId);
    expect(config.ios.bundleIdentifier).toBe('app.rhythm.daily'); expect(info.NSSupportsLiveActivities).toBe(true); expect(info.CKSharingSupported).toBe(true);
    expect(config.ios.entitlements['com.apple.security.application-groups']).toContain('group.app.rhythm.daily');
    expect(info.NSUserTrackingUsageDescription).toBeUndefined();
    expect(fs.existsSync(path.join(app, 'ios'))).toBe(beforeIos); expect(fs.existsSync(path.join(app, 'android'))).toBe(beforeAndroid);
  }, 60_000);
  test('dynamic config retains supplied base settings, unrelated plugins and a single advertising plugin', () => {
    const supplied = { name: 'Preserved', slug: 'preserved', ios: { infoPlist: { ExistingMarker: true } }, plugins: ['expo-iap', ['react-native-google-mobile-ads', {}], ['react-native-google-mobile-ads', {}]] };
    const result = configure({ config: supplied });
    expect(result.name).toBe('Preserved'); expect(result.ios.infoPlist).toEqual({ ExistingMarker: true }); expect(result.plugins).toContain('expo-iap');
    const ads = result.plugins.filter(p => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads'); expect(ads).toHaveLength(1); expect(ads[0][1].delayAppMeasurementInit).toBe(true);
    expect(result.plugins).toContain('./plugins/with-rhythm-icloud-kvs'); expect(result.plugins).toContain('./plugins/with-rhythm-family');
  });
});
describe('Swift source contracts only — NOT Native execution', () => {
  test.each(['savePhoto','saveWidgetPhoto','saveAffirmationPhoto'])('%s uses the same throwing atomic publisher, without deleting destination', name => {
    const body = nativeCall(name);
    expect(body).toContain('throws -> Bool'); expect(body).toContain('try self.publishPhotoAtomically(from: sourceURL, to: destination)');
    expect(body).not.toMatch(/removeItem|moveItem|appendingPathExtension\("tmp"\)/); expect(body.indexOf('try self.publishPhotoAtomically')).toBeLessThan(body.indexOf('return true'));
  });
  test('copy completes, then synchronizes and closes, before publishing by POSIX rename', () => {
    const steps = ['try manager.copyItem(at: source, to: temporary)', 'try writer.synchronize()', 'try writer.close()', 'Darwin.rename(oldPath, newPath)'];
    const positions = steps.map(step => helper.indexOf(step)); expect(positions.every(n => n >= 0)).toBe(true); expect(positions).toEqual([...positions].sort((a,b) => a-b));
  });
  test('initial save and replacement use one same-directory rename with no destination-existence branch', () => {
    expect(helper).toContain('destination.deletingLastPathComponent()'); expect(helper).toContain('directory.appendingPathComponent'); expect(helper).toContain('Darwin.rename(');
    expect(helper).not.toContain('fileExists(atPath: destination'); expect(helper).not.toContain('removeItem(at: destination');
  });
  test('rename failure propagates captured POSIX error instead of unlinking or falling back to copy', () => {
    expect(helper).toContain('return (result, errno)'); expect(helper).toMatch(/guard result == 0 else\s*\{\s*throw NSError\(domain: NSPOSIXErrorDomain, code: Int\(errorCode\)/);
    expect(helper).not.toMatch(/\bmoveItem\s*\(/); expect(helper).not.toContain('copyItem(at: source, to: destination)');
  });
  test('unique staging path is cleaned by defer even when copy or synchronization throws', () => {
    expect(helper).toContain('UUID().uuidString'); expect(helper).toContain('defer { try? manager.removeItem(at: temporary) }');
    expect(helper.indexOf('defer { try? manager.removeItem(at: temporary) }')).toBeLessThan(helper.indexOf('try manager.copyItem'));
    expect(helper).toMatch(/catch\s*\{\s*try\? writer.close\(\)\s*throw error/); expect(helper).not.toContain('removeItem(at: source)');
  });
  test('app photo writers and snapshot cleanup share the same process-wide lock', () => {
    expect(swift).toContain('private static let photoFileLock = NSLock()');
    expect(helper).toContain('Self.photoFileLock.lock()'); expect(helper).toContain('defer { Self.photoFileLock.unlock() }');
    const snapshot = nativeCall('saveSnapshot'); expect(snapshot).toContain('Self.photoFileLock.lock()'); expect(snapshot).toContain('defer { Self.photoFileLock.unlock() }');
    expect(snapshot.indexOf('Self.photoFileLock.lock()')).toBeLessThan(snapshot.indexOf('defaults.set(snapshot')); expect(helper.indexOf('Self.photoFileLock.lock()')).toBeLessThan(helper.indexOf('contentsOfDirectory'));
  });
  test('orphan cleanup scans only target App Group directory and a reserved UUID staging namespace', () => {
    expect(helper).toContain('contentsOfDirectory(at: directory'); expect(helper).toContain('name.hasPrefix(Self.photoStagePrefix)'); expect(helper).toContain('name.hasSuffix(".tmp")'); expect(helper).toContain('UUID(uuidString:');
    expect(helper).toContain('candidate.standardizedFileURL != source.standardizedFileURL'); expect(helper).not.toContain('contentsOfDirectory(at: source');
  });
  test('App Group, published names and Widget reader remain on the existing format', () => {
    expect(swift).toContain('"group.app.rhythm.daily"'); expect(swift).toContain('"rhythm-widget-photo.jpg"'); expect(swift).toContain('"rhythm-widget-photo-"'); expect(swift).toContain('"rhythm-affirmation-photo-"');
    expect(nativeCall('saveAffirmationPhoto')).toContain('(1...3).contains(slot)');
    const reader = fs.readFileSync(path.join(app,'widget/RhythmWidget.swift'),'utf8'); expect(reader).toContain('UIImage(contentsOfFile: url.path)'); expect(reader).not.toContain('.rhythm-widget-photo-stage-');
  });
});
