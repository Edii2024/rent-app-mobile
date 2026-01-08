const createExpoWebpackConfigAsync = require('@expo/webpack-config');

module.exports = async function (env, argv) {
  const config = await createExpoWebpackConfigAsync(
    {
      ...env,
      babel: {
        dangerouslyAddModulePathsToTranspile: ['@gluestack-ui/themed', '@gluestack-style/react']
      }
    },
    argv
  );

  // Ensure proper module resolution
  config.resolve = {
    ...config.resolve,
    fallback: {
      ...config.resolve.fallback,
      crypto: false,
      stream: false,
      buffer: false,
    },
  };

  return config;
};
