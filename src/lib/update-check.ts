export interface ReleaseCheckResult {
  hasUpdate: boolean;
  latestVersion: string;
  releaseUrl: string;
  apkUrl: string | null;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map((x) => Number(x) || 0);
  const pb = b.replace(/^v/i, "").split(".").map((x) => Number(x) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function checkLatestRelease(currentVersion: string): Promise<ReleaseCheckResult> {
  const res = await fetch(
    "https://api.github.com/repos/jubayer4455/bhromon-khata/releases/latest",
    { headers: { Accept: "application/vnd.github+json" } }
  );
  if (!res.ok) {
    throw new Error("আপডেট তথ্য আনা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।");
  }
  const data = (await res.json()) as {
    tag_name?: string;
    html_url?: string;
    assets?: Array<{ name?: string; browser_download_url?: string }>;
  };
  const latestVersion = (data.tag_name ?? currentVersion).replace(/^v/i, "");
  const apkAsset = data.assets?.find((a) => a.name?.endsWith(".apk"));
  return {
    hasUpdate: compareSemver(latestVersion, currentVersion) > 0,
    latestVersion,
    releaseUrl:
      data.html_url ?? "https://github.com/jubayer4455/bhromon-khata/releases/latest",
    apkUrl: apkAsset?.browser_download_url ?? null,
  };
}
