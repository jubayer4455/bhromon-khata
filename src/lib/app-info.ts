export const APP_VERSION = "1.1.0";
export const APK_SIZE_LABEL = "৭.৫ MB";
export const APP_PACKAGE_ID = "com.bhromonkhata.app";
export const GITHUB_REPO_URL = "https://github.com/jubayer4455/bhromon-khata";
export const LIVE_WEB_URL = "https://bhromon-khata.vercel.app";
export const APK_DOWNLOAD_URL = "/downloads/bhromon-khata.apk";
export const APK_DOWNLOAD_FILENAME = `bhromon-khata-v${APP_VERSION}.apk`;

export function toBanglaVersion(version: string): string {
  const digits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return version.replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export function isNativeAndroidApp(): boolean {
  if (import.meta.env.VITE_APP_TARGET === "android") {
    return true;
  }
  if (typeof window === "undefined") return false;
  const cap = (
    window as unknown as {
      Capacitor?: { isNativePlatform?: () => boolean };
    }
  ).Capacitor;
  return Boolean(cap?.isNativePlatform?.());
}
