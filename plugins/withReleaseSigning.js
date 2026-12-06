/**
 * Release APK'yı kendi anahtarımızla imzalar.
 *
 * İmza bilgisi ortam değişkenlerinden okunur (GitHub Actions):
 *   AYETANLA_KEYSTORE_PATH, AYETANLA_KEYSTORE_PASSWORD, AYETANLA_KEY_ALIAS
 * Değişkenler yoksa (yerel derleme, fork) Expo şablonundaki debug imzası
 * kullanılır; böylece derleme hiçbir ortamda kırılmaz.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// ayetanla-release-signing';

const RELEASE_SIGNING = `
        release { ${MARKER}
            if (System.getenv('AYETANLA_KEYSTORE_PATH')) {
                storeFile file(System.getenv('AYETANLA_KEYSTORE_PATH'))
                storePassword System.getenv('AYETANLA_KEYSTORE_PASSWORD')
                keyAlias System.getenv('AYETANLA_KEY_ALIAS')
                keyPassword System.getenv('AYETANLA_KEYSTORE_PASSWORD')
                storeType 'pkcs12'
            }
        }`;

function applySigning(gradle) {
  if (gradle.includes(MARKER)) return gradle;

  const signingStart = gradle.indexOf('signingConfigs {');
  const debugBlock = /(signingConfigs \{\s*debug \{[^}]*\})/;
  if (signingStart < 0 || !debugBlock.test(gradle)) {
    throw new Error('withReleaseSigning: signingConfigs.debug bloğu bulunamadı.');
  }
  let next = gradle.replace(debugBlock, `$1${RELEASE_SIGNING}`);

  const releaseUsesDebug = /(release \{[\s\S]*?)signingConfig signingConfigs\.debug/;
  const buildTypesStart = next.indexOf('buildTypes {');
  if (buildTypesStart < 0) {
    throw new Error('withReleaseSigning: buildTypes bloğu bulunamadı.');
  }
  const head = next.slice(0, buildTypesStart);
  const tail = next.slice(buildTypesStart);
  if (!releaseUsesDebug.test(tail)) {
    throw new Error('withReleaseSigning: release imza satırı bulunamadı.');
  }
  next =
    head +
    tail.replace(
      releaseUsesDebug,
      "$1signingConfig System.getenv('AYETANLA_KEYSTORE_PATH') ? signingConfigs.release : signingConfigs.debug",
    );
  return next;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (mod) => {
    if (mod.modResults.language !== 'groovy') {
      throw new Error('withReleaseSigning: yalnızca Groovy build.gradle desteklenir.');
    }
    mod.modResults.contents = applySigning(mod.modResults.contents);
    return mod;
  });
};
