import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bhromonkhata.app",
  appName: "ভ্রমণ খাতা",
  webDir: "dist",
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: "#FAF7F0",
      showSpinner: false,
    },
    StatusBar: {
      backgroundColor: "#2E6B4E",
      style: "DARK",
      overlaysWebView: false,
    },
  },
  android: {
    allowMixedContent: false,
    backgroundColor: "#faf7f0",
  },
};

export default config;
