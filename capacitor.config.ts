import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.bhromonkhata.app",
  appName: "ভ্রমণ খাতা",
  webDir: "dist",
  android: {
    allowMixedContent: false,
    backgroundColor: "#faf7f0",
  },
};

export default config;
