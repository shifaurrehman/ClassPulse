module.exports = function (api) {
  // api.env() must be read before api.cache() is configured.
  const isTest = api.env("test");
  api.cache(true);
  return {
    // In tests the NativeWind transform is skipped: className props stay inert
    // so pure logic and structure render without css-interop (TEST_STRATEGY.md).
    presets: isTest ? ["babel-preset-expo"] : ["babel-preset-expo", "nativewind/babel"],
  };
};
