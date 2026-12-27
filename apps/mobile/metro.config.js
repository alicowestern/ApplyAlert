const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// Monorepo root
const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const defaultConfig = getDefaultConfig(projectRoot);

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [monorepoRoot],
  server: {
    // Android sometimes fails to read the bundle when progress updates are mixed
    // into it, and stays on a blank screen. Without this header Metro sends it plain.
    enhanceMiddleware: (middleware) => (req, res, next) => {
      if (req.headers.accept?.includes('multipart/mixed')) {
        delete req.headers.accept;
      }
      return middleware(req, res, next);
    },
  },
  resolver: {
    // Android builds write thousands of files here; watching them stalls Metro
    blockList: [defaultConfig.resolver.blockList].flat().concat(
      /[\\/]android[\\/](?:app[\\/])?(?:build|\.cxx|\.gradle)[\\/]/,
    ).filter(Boolean),
    // Ensure Metro can find packages in the monorepo
    nodeModulesPaths: [
      path.resolve(projectRoot, 'node_modules'),
      path.resolve(monorepoRoot, 'node_modules'),
    ],
  },
};

module.exports = mergeConfig(defaultConfig, config);
