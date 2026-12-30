const { getDefaultConfig } = require('expo/metro-config');

/** Metro configuration for Scheme Saathi (Expo + React Native). */
const config = getDefaultConfig(__dirname);

config.resolver.assetExts = config.resolver.assetExts ?? [];
config.resolver.sourceExts = [...config.resolver.sourceExts, 'ts', 'tsx'];

module.exports = config;
