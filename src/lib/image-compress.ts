export async function compressReceiptImage(
  file: File,
  options?: { maxDimension?: number; quality?: number }
): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("দয়া করে রসিদের একটি ছবি (JPG/PNG/WebP) নির্বাচন করুন।");
  }

  const maxDim = options?.maxDimension ?? 960;
  const quality = options?.quality ?? 0.72;

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("ছবি পড়া যায়নি।"));
    };
    reader.onerror = () => reject(new Error("ছবি পড়া যায়নি।"));
    reader.readAsDataURL(file);
  });

  if (typeof document === "undefined") {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const targetW = Math.max(1, Math.round(img.width * ratio));
      const targetH = Math.max(1, Math.round(img.height * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      try {
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
