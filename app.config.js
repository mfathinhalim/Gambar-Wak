const appJson = require("./app.json");

module.exports = {
  ...appJson.expo,

  plugins: appJson.expo.plugins.map((plugin) => {
    if (
      Array.isArray(plugin) &&
      plugin[0] === "react-native-google-mobile-ads"
    ) {
      return [
        plugin[0],
        {
          ...plugin[1],

          androidAppId:
            process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID ||
            "ca-app-pub-3940256099942544~3347511713",

          iosAppId:
            process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID ||
            "ca-app-pub-3940256099942544~1458002511",
        },
      ];
    }

    return plugin;
  }),
};
