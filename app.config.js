/**
 * app.json'ı genişletir:
 * - Android versionCode'u CI çalıştırma numarasından alır (AYETANLA_VERSION_CODE);
 *   böylece her yeni APK eskisinin üzerine güncelleme olarak kurulur.
 * - Release imzası için config plugin'i ekler.
 */
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    versionCode: Number(process.env.AYETANLA_VERSION_CODE) || 1,
  },
  plugins: [...(config.plugins ?? []), './plugins/withReleaseSigning'],
});
