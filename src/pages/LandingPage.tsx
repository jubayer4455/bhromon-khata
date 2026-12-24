import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  Camera,
  Code2,
  Compass,
  Download,
  ExternalLink,
  HandCoins,
  HardDrive,
  Layers,
  Lock,
  PiggyBank,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { ThemeToggleButton } from "@/components/ThemeToggleButton";
import { ZubroLogo } from "@/components/ZubroLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  APK_DOWNLOAD_FILENAME,
  APK_DOWNLOAD_URL,
  APK_SIZE_LABEL,
  APP_NAME,
  APP_SUBTITLE,
  APP_VERSION,
  GITHUB_REPO_URL,
  toBanglaVersion,
} from "@/lib/app-info";
import { formatTaka } from "@/lib/format";

type PreviewTab = "wallet" | "breakdown" | "planner" | "trip";

export function LandingPage() {
  useDocumentTitle(`${APP_NAME} — ${APP_SUBTITLE}`);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("wallet");

  const features = [
    {
      icon: Wallet,
      title: "সব ওয়ালেট এক জায়গায় (কত আছে)",
      description:
        "ক্যাশ/মানিব্যাগ, বিকাশ, নগদ, ব্যাংক ও সঞ্চয়—সব অ্যাকাউন্ট মিলিয়ে মুহূর্তেই দেখুন মোট কত টাকা হাতে আছে।",
    },
    {
      icon: Layers,
      title: "নোট ও ক্যাশ-আউট ভাঙানো (কোন কাজে কত)",
      description:
        "বিকাশ থেকে ১০,০০০ ক্যাশ-আউট বা ৫,০০০ টাকার নোট ভেঙে ঠিক কোন কোন কাজে কত খরচ হলো ও কত বাকি রইল তার লাইভ ট্র্যাক।",
    },
    {
      icon: Banknote,
      title: "নোট গণনা ক্যালকুলেটর (৳১,০০০..৳১)",
      description:
        "পকেটের আসল নোট গুনে ১ ক্লিকেই অ্যাপের ক্যাশ ব্যালেন্সের সাথে মিলিয়ে নিন—১ টাকাও গরমিল হবে না।",
    },
    {
      icon: HandCoins,
      title: "ধার-দেনা (পাওনা-বাকি) ও WhatsApp",
      description:
        "কে কত পাবে বা আপনি কার কাছে পাবেন, আংশিক পরিশোধের হিসাব এবং ১-ক্লিকে WhatsApp রিমাইন্ডার মেসেজ।",
    },
    {
      icon: CalendarClock,
      title: "মাসিক বাজেট, নিয়মিত বিল ও সঞ্চয় লক্ষ্য",
      description:
        "দৈনিক খরচের গতি দেখে বাজেট আর কতদিন চলবে, বাসা ভাড়া/ওয়াইফাই বিল রিমাইন্ডার ও ফোন/ট্যুরের জন্য সেভিংস গোল।",
    },
    {
      icon: Compass,
      title: "বন্ধুদের ট্যুর হিসাব ও QR মীমাংসা",
      description:
        "ট্যুরে গেলে সমান, শতাংশ, অনুপাত বা কাস্টম ৫ পদ্ধতিতে ভাগ, চেকলিস্ট, রসিদ ছবি এবং সার্ভার ছাড়াই QR কোড শেয়ার।",
    },
  ];

  const installSteps = [
    {
      step: "১",
      title: "APK ফাইল ডাউনলোড করুন",
      text: `উপরে “Android APK ডাউনলোড করুন” বাটনে ট্যাপ করে ফোনে নিরাপদে ফাইলটি নামিয়ে নিন (${APK_SIZE_LABEL})।`,
    },
    {
      step: "২",
      title: "অজানা উৎস অনুমতি দিন",
      text: "ডাউনলোড করা ফাইলটি ট্যাপ করে খুলুন এবং ব্রাউজার চাইলে “Allow from this source” অনুমতি দিন।",
    },
    {
      step: "৩",
      title: "প্রতিদিন ও ট্যুরে ব্যবহার করুন",
      text: "ইনস্টল হতেই অ্যাপের নেভিগেশনে পেয়ে যাবেন দৈনিক পকেট, ভাঙানোর খাতা, ধার-বাজেট এবং বন্ধুদের ট্যুর হিসাব!",
    },
  ];

  const previewTabs: ReadonlyArray<{ id: PreviewTab; label: string }> = [
    { id: "wallet", label: "পকেট ও ওয়ালেট" },
    { id: "breakdown", label: "টাকা ভাঙানো" },
    { id: "planner", label: "ধার-দেনা ও বিল" },
    { id: "trip", label: "ট্যুর মীমাংসা" },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--border)]/70 bg-[var(--card)]/85 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <ZubroLogo className="h-10 w-10 shrink-0 rounded-2xl shadow-sm" />
            <div className="min-w-0">
              <span className="block text-lg font-bold leading-tight text-[var(--foreground)] truncate">
                {APP_NAME}
              </span>
              <span className="block text-xs text-[var(--muted-foreground)] truncate">
                {APP_SUBTITLE}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton />
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                <Code2 className="h-4 w-4" />
                GitHub
              </a>
            </Button>
            <Button asChild size="sm">
              <a href={APK_DOWNLOAD_URL} download={APK_DOWNLOAD_FILENAME}>
                <Download className="h-4 w-4" />
                APK ডাউনলোড
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-8 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="positive" className="px-3 py-1">
                  <Code2 className="h-3.5 w-3.5" />
                  ১০০% ওপেন সোর্স (MIT)
                </Badge>
                <Badge variant="outline" className="px-3 py-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--primary)]" />
                  সার্ভার বা ডেটাবেস ছাড়াই অন-ডিভাইস অ্যাপ
                </Badge>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-6xl leading-[1.15]">
                {APP_NAME}
              </h1>

              <p className="max-w-xl text-lg text-[var(--muted-foreground)] sm:text-xl leading-relaxed">
                প্রতিদিনের পকেটে মোট কত টাকা আছে, কত ভাঙলেন ও ঠিক কোন কাজের জন্য ভাঙলেন—সাথে
                বন্ধুদের ট্যুরের খরচ ও অটো মীমাংসা। এক অ্যাপে সব হিসাব।
              </p>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center pt-1">
                <Button asChild size="lg" className="w-full sm:w-auto text-base px-7">
                  <a href={APK_DOWNLOAD_URL} download={APK_DOWNLOAD_FILENAME}>
                    <Download className="h-5 w-5" />
                    Android APK ডাউনলোড করুন
                  </a>
                </Button>

                <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                  <Link to="/dashboard">
                    <Sparkles className="h-4 w-4" />
                    ওয়েবে চালিয়ে দেখুন
                  </Link>
                </Button>

                <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
                  <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                    <Code2 className="h-4 w-4" />
                    সোর্স কোড (GitHub)
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="h-3.5 w-3.5 text-[var(--primary)]" />
                  সংস্করণ v{toBanglaVersion(APP_VERSION)} · {APK_SIZE_LABEL}
                </span>
                <span>· Android 7.0+ ও iOS/Web PWA</span>
                <span>· পিন লক ও ডার্ক মোড</span>
              </div>
            </div>

            {/* Interactive Phone Mockup */}
            <div className="lg:col-span-6">
              <Card className="overflow-hidden border-[var(--border)] bg-[var(--card)] p-5 sm:p-7 space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--border)]/70 pb-4">
                  <div>
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      নেটিভ অ্যাপ ইন্টারফেস · সম্পূর্ণ অফলাইন
                    </span>
                    <h2 className="mt-0.5 text-xl font-bold">আমার পকেট ও ট্যুর</h2>
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                      ক্যাশ + বিকাশ + নগদ + ব্যাংক · ভ্রমণ খাতা
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[var(--secondary)] px-3.5 py-2 text-right">
                    <span className="block text-[11px] text-[var(--muted-foreground)]">
                      সব মিলিয়ে হাতে আছে
                    </span>
                    <span className="text-lg font-bold text-[var(--primary)] tabular-nums-bn">
                      {formatTaka(45323)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 rounded-2xl bg-[var(--secondary)]/85 p-1">
                  {previewTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPreviewTab(tab.id)}
                      className={`flex-1 min-w-[78px] rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                        previewTab === tab.id
                          ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                          : "text-[var(--muted-foreground)]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {previewTab === "wallet" && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-2xl bg-[var(--secondary)]/70 p-3">
                        <span className="text-[11px] text-[var(--muted-foreground)]">মানিব্যাগ</span>
                        <p className="text-sm font-bold tabular-nums-bn">{formatTaka(4230)}</p>
                      </div>
                      <div className="rounded-2xl bg-[var(--secondary)]/70 p-3">
                        <span className="text-[11px] text-[var(--muted-foreground)]">বিকাশ</span>
                        <p className="text-sm font-bold tabular-nums-bn">{formatTaka(13093)}</p>
                      </div>
                      <div className="rounded-2xl bg-[var(--secondary)]/70 p-3">
                        <span className="text-[11px] text-[var(--muted-foreground)]">ব্যাংক</span>
                        <p className="text-sm font-bold tabular-nums-bn">{formatTaka(28000)}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/60 px-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <ArrowDownLeft className="h-4 w-4 text-[var(--positive)]" />
                        বেতন / প্রজেক্ট জমা (ব্যাংক)
                      </span>
                      <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                        +{formatTaka(22000)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/60 px-4 py-3 text-sm">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <ArrowUpRight className="h-4 w-4 text-[var(--negative)]" />
                        মাছ ও কাঁচাবাজার (মানিব্যাগ)
                      </span>
                      <span className="font-bold tabular-nums-bn">-{formatTaka(1650)}</span>
                    </div>
                  </div>
                )}

                {previewTab === "breakdown" && (
                  <div className="space-y-2.5">
                    <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/70 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm">বিকাশ থেকে ৫,০০০ টাকা ভাঙলাম</span>
                        <Badge variant="positive">বাকি ট্র্যাকিং</Badge>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)] tabular-nums-bn">
                        ক্যাশ-আউট চার্জ: ৳৯৩ · খরচ হয়েছে: ৳১,৯৭০ ·{" "}
                        <strong className="text-[var(--positive)]">হাতে বাকি: ৳৩,০৩০</strong>
                      </p>
                      <div className="h-2 w-full rounded-full bg-[var(--secondary)] overflow-hidden">
                        <div className="h-full w-[39%] rounded-full bg-[var(--primary)]" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-[var(--secondary)]/60 px-4 py-2.5 text-xs">
                      <span>কাজের বিবরণ: বাজার, রিকশা ও মেট্রো</span>
                      <span className="font-bold">৳১,৯৭০ গেছে</span>
                    </div>
                  </div>
                )}

                {previewTab === "planner" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-[var(--positive-bg)]/60 px-4 py-3 text-sm">
                      <span className="font-semibold">রাফি → আপনার কাছে পাওনা বাকি</span>
                      <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                        +{formatTaka(1000)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 px-4 py-3 text-sm">
                      <span className="font-semibold">ওয়াইফাই ও মোবাইল বিল · মাসিক</span>
                      <Badge variant="outline">১ ক্লিকে পরিশোধ</Badge>
                    </div>
                  </div>
                )}

                {previewTab === "trip" && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--background)]/65 px-4 py-3 text-sm">
                      <span className="font-semibold">কক্সবাজার ট্রিপ · সাকিব → রহিম</span>
                      <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                        {formatTaka(1500)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl bg-[var(--secondary)]/65 px-4 py-3 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold">
                        <QrCode className="h-4 w-4 text-[var(--primary)]" />
                        সার্ভার ছাড়া QR লিংক ও PNG রিপোর্ট
                      </span>
                      <Badge variant="positive">ট্যুর মোড</Badge>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12">
          <div className="mb-8 space-y-2">
            <span className="text-xs font-bold text-[var(--primary)]">অ্যাপের ফিচারসমূহ</span>
            <h2 className="text-2xl font-bold sm:text-3xl">প্রতিদিনের হিসাব ও ট্যুরের পূর্ণ সমাধান</h2>
            <p className="text-sm text-[var(--muted-foreground)] sm:text-base max-w-2xl">
              ট্যুর না থাকলেও প্রতিদিন নিজের পকেট, বিকাশ/নগদ ক্যাশ-আউট, ধার-দেনা ও বাজেটের হিসাব রাখুন
              সবচেয়ে সহজ বাংলা ইন্টারফেসে।
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card key={feat.title} className="h-full">
                  <CardContent className="p-6">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary)]/12 text-[var(--primary)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-[var(--foreground)]">{feat.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {feat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* APK Installation & Privacy */}
        <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12">
          <Card className="p-6 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <span className="text-xs font-bold text-[var(--primary)]">
                    ইনস্টলেশন ও ব্যবহার নির্দেশিকা
                  </span>
                  <h2 className="mt-1 text-2xl font-bold">APK ইনস্টল করার ৩টি সহজ ধাপ</h2>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  {installSteps.map((s) => (
                    <div
                      key={s.step}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--background)]/75 p-4 space-y-1.5"
                    >
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[var(--primary)] text-xs font-bold text-[var(--primary-foreground)]">
                        {s.step}
                      </span>
                      <h3 className="font-bold text-sm">{s.title}</h3>
                      <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                        {s.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 rounded-3xl border border-[var(--border)] bg-[var(--secondary)]/65 p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <HardDrive className="h-5 w-5 text-[var(--primary)]" />
                  <h3 className="font-bold text-base">সম্পূর্ণ নিজস্ব ডিভাইসে ডেটা ও প্রাইভেসি</h3>
                </div>
                <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                  আপনার ওয়ালেট ব্যালেন্স, টাকা ভাঙানোর হিসাব, ধার-দেনা বা রসিদের ছবি কোনো ক্লাউড
                  সার্ভারে যায় না। ৪-সংখ্যার পিন লক এবং ১-ক্লিকে JSON ব্যাকআপ সুবিধা রয়েছে।
                </p>
                <div className="flex flex-wrap gap-2.5">
                  <Button asChild size="sm">
                    <a href={APK_DOWNLOAD_URL} download={APK_DOWNLOAD_FILENAME}>
                      <Download className="h-4 w-4" />
                      APK ডাউনলোড
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">
                      <Lock className="h-3.5 w-3.5" />
                      <PiggyBank className="h-3.5 w-3.5" />
                      <Camera className="h-3.5 w-3.5" />
                      GitHub রিপোজিটরি
                    </a>
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </section>
      </main>

      <footer className="border-t border-[var(--border)]/70 py-6 text-center text-xs text-[var(--muted-foreground)]">
        {APP_NAME} · MIT ওপেন সোর্স অ্যাপ · সংস্করণ v{toBanglaVersion(APP_VERSION)} ·{" "}
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[var(--primary)] hover:underline"
        >
          GitHub-এ দেখুন
        </a>
      </footer>
    </div>
  );
}
