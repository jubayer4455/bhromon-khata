import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

function triggerBrowserDownload(url: string, filename: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function saveOrShareTextFile(options: {
  filename: string;
  content: string;
  mimeType: string;
  shareTitle?: string;
}): Promise<"native-share" | "web-download"> {
  if (Capacitor.isNativePlatform()) {
    const res = await Filesystem.writeFile({
      path: options.filename,
      data: options.content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: options.shareTitle ?? options.filename,
      files: [res.uri],
      dialogTitle: options.shareTitle ?? "ফাইল সংরক্ষণ বা শেয়ার করুন",
    });
    return "native-share";
  }

  const blob = new Blob([options.content], { type: options.mimeType });
  const url = URL.createObjectURL(blob);
  triggerBrowserDownload(url, options.filename);
  URL.revokeObjectURL(url);
  return "web-download";
}

export async function saveOrShareDataUrl(options: {
  filename: string;
  dataUrl: string;
  shareTitle: string;
  shareText?: string;
}): Promise<"native-share" | "web-download"> {
  if (Capacitor.isNativePlatform()) {
    const commaIdx = options.dataUrl.indexOf(",");
    const base64Data = commaIdx >= 0 ? options.dataUrl.slice(commaIdx + 1) : options.dataUrl;
    const res = await Filesystem.writeFile({
      path: options.filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: options.shareTitle,
      text: options.shareText,
      files: [res.uri],
      dialogTitle: options.shareTitle,
    });
    return "native-share";
  }

  triggerBrowserDownload(options.dataUrl, options.filename);
  return "web-download";
}
