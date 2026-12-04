const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// content.db'yi paket içine asset olarak alabilmek için
config.resolver.assetExts.push('db');
// expo-sqlite web sürümü wa-sqlite wasm dosyasını asset olarak ister
config.resolver.assetExts.push('wasm');

module.exports = config;
