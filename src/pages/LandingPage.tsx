import { Link } from "react-router-dom";
import {
  BarChart3,
  Calculator,
  CheckCircle2,
  Code2,
  Coins,
  Download,
  ExternalLink,
  FileSpreadsheet,
  HardDrive,
  MapPin,
  Receipt,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import {
  APK_DOWNLOAD_FILENAME,
  APK_DOWNLOAD_URL,
  APP_VERSION,
  GITHUB_REPO_URL,
} from "@/lib/app-info";
import { formatTaka, toBanglaNumber } from "@/lib/format";

export function LandingPage() {
  useDocumentTitle("ভ্রমণ খাতা — ওপেন সোর্স অফলাইন ভ্রমণ হিসাব অ্যাপ");

  const features = [
    {
      icon: Receipt,
      title: "কোথায় কত খরচ হলো",
      description:
        "খাবার, যাতায়াত, হোটেল, টিকিট বা কেনাকাটা—প্রতিটি খরচের স্থান, তারিখ, নোট এবং কার ভাগে কত পড়ল সব লিখে রাখুন।",
    },
    {
      icon: Coins,
      title: "কে কত টাকা দিল ও পকেট খরচ",
      description:
        "বন্ধুরা কে কত টাকা ট্রিপ ফান্ডে জমা দিয়েছে এবং কে নিজের পকেট থেকে খরচ করেছে—সব আলাদাভাবে হিসাব থাকবে।",
    },
    {
      icon: Calculator,
      title: "৩ ধরনের ভাগ ও অটো মীমাংসা",
      description:
        "সবাই সমান, নির্বাচিতরা, বা নিজের মতো কাস্টম ভাগ—শেষে সর্বনিম্ন লেনদেনে কে কাকে কত দেবে অটোমেটিক হিসাব।",
    },
    {
      icon: BarChart3,
      title: "ভিজ্যুয়াল রিপোর্ট ও চার্ট",
      description:
        "খাত অনুযায়ী ডোনাট চার্ট, শীর্ষ ৮ স্থান ও দিনভিত্তিক খরচের বার চার্ট এবং বন্ধুদের সম্পূর্ণ ব্যালেন্স সারণি।",
    },
    {
      icon: FileSpreadsheet,
      title: "PNG রিপোর্ট, WhatsApp ও CSV",
      description:
        "মেসেঞ্জার/হোয়াটসঅ্যাপ গ্রুপে পাঠাতে রিপোর্ট ছবি (PNG), টেক্সট তাগাদা মেসেজ, প্রিন্ট/PDF এবং এক্সেল CSV ডাউনলোড।",
    },
    {
      icon: HardDrive,
      title: "ডিভাইসেই সব ডেটা (No Database)",
      description:
        "কোনো অ্যাকাউন্ট, লগইন বা আলাদা সার্ভার ডেটাবেস নেই। যে ফোনে ইনস্টল করবেন, ডেটা কেবল সেই ফোনের ভেতরেই সুরক্ষিত থাকবে।",
    },
  ];

  const installSteps = [
    {
      step: "১",
      title: "APK ফাইল ডাউনলোড করুন",
      text: "উপরের “Android APK ডাউনলোড করুন” বাটনে ট্যাপ করে সরাসরি ফোনে নামিয়ে নিন।",
    },
    {
      step: "২",
      title: "অ্যাপটি ইনস্টল করুন",
      text: "ডাউনলোড করা ফাইলে ট্যাপ করুন এবং প্রয়োজন হলে “Allow from this source” অনুমতি দিন।",
    },
    {
      step: "৩",
      title: "অফলাইনে হিসাব শুরু করুন",
      text: "কোনো সাইন-ইন ছাড়াই সরাসরি ভ্রমণ ও বন্ধু যোগ করে হিসাব রাখা শুরু করুন।",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-[var(--border)]/70 bg-[var(--card)]/85 backdrop-blur-md sticky top-0 z-30">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3.5 sm:px-8">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-lg font-bold leading-tight text-[var(--foreground)]">
                ভ্রমণ খাতা
              </span>
              <span className="block text-xs text-[var(--muted-foreground)]">
                ওপেন সোর্স অফলাইন অ্যাপ
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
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
                  সার্ভার বা ডেটাবেস ছাড়াই অফলাইন
                </Badge>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-6xl leading-[1.15]">
                ভ্রমণ খাতা
              </h1>

              <p className="max-w-xl text-lg text-[var(--muted-foreground)] sm:text-xl leading-relaxed">
                বন্ধুদের ভ্রমণের খরচ, জমার হিসাব আর কে কাকে কত দেবে—সব রাখুন আপনার নিজের
                ফোনেই, সম্পূর্ণ অফলাইনে।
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
                  সংস্করণ v{toBanglaNumber(Number(APP_VERSION.split(".")[0]))}.{toBanglaNumber(0)}.{toBanglaNumber(0)} · ৩.৪ MB
                </span>
                <span>· Android 7.0+</span>
                <span>· কোনো অ্যাকাউন্ট বা লগইন লাগে না</span>
              </div>
            </div>

            {/* App Preview Mockup */}
            <div className="lg:col-span-6">
              <Card className="overflow-hidden border-[var(--border)] bg-[var(--card)] p-5 sm:p-7">
                <div className="flex items-center justify-between border-b border-[var(--border)]/70 pb-4">
                  <div>
                    <span className="text-xs font-semibold text-[var(--primary)]">
                      অ্যান্ড্রয়েড অ্যাপ প্রিভিউ · এই ডিভাইসে সংরক্ষিত
                    </span>
                    <h2 className="mt-0.5 text-xl font-bold">কক্সবাজার ট্রিপ</h2>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[var(--muted-foreground)]">
                      <MapPin className="h-3.5 w-3.5 text-[var(--primary)]" />
                      কক্সবাজার ও ইনানী · ৪ বন্ধু
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[var(--secondary)] px-3.5 py-2 text-right">
                    <span className="block text-[11px] text-[var(--muted-foreground)]">
                      মোট খরচ
                    </span>
                    <span className="text-lg font-bold text-[var(--foreground)] tabular-nums-bn">
                      {formatTaka(19800)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[var(--secondary)]/70 p-3.5">
                    <span className="text-xs text-[var(--muted-foreground)]">বন্ধুদের জমা</span>
                    <p className="mt-1 text-lg font-bold tabular-nums-bn">
                      {formatTaka(15000)}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[var(--positive-bg)] p-3.5">
                    <span className="text-xs text-[var(--positive)]">হাতে আছে</span>
                    <p className="mt-1 text-lg font-bold text-[var(--positive)] tabular-nums-bn">
                      {formatTaka(600)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 space-y-2.5">
                  <div className="flex items-center justify-between rounded-2xl border border-[var(--border)]/80 bg-[var(--background)]/60 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold">দুপুরের সামুদ্রিক খাবার</p>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        পৌষী রেস্তোরাঁ · রাহিম দিয়েছে · ৪ জনে ভাগ
                      </p>
                    </div>
                    <span className="font-bold tabular-nums-bn">{formatTaka(2400)}</span>
                  </div>

                  <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-[var(--positive-bg)]/60 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-[var(--positive)] shrink-0" />
                      <p className="text-sm font-semibold">নাফিস → রাহিম</p>
                    </div>
                    <span className="font-bold text-[var(--positive)] tabular-nums-bn">
                      {formatTaka(1250)}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12">
          <div className="mb-8 space-y-2">
            <span className="text-xs font-bold text-[var(--primary)]">ফিচারসমূহ</span>
            <h2 className="text-2xl font-bold sm:text-3xl">অ্যাপে কী কী সুবিধা পাবেন</h2>
            <p className="text-sm text-[var(--muted-foreground)] sm:text-base max-w-2xl">
              ট্রিপ চলাকালীন মোবাইল থেকে ঝটপট খরচ লেখা থেকে শুরু করে ভ্রমণ শেষে সবার পাওনা-দেনা
              মীমাংসা পর্যন্ত সবকিছু এক অ্যাপে।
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
                    <h3 className="mt-4 text-lg font-bold text-[var(--foreground)]">
                      {feat.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {feat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* How to Install & Privacy */}
        <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-8 sm:py-12">
          <Card className="p-6 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <span className="text-xs font-bold text-[var(--primary)]">
                    অ্যান্ড্রয়েড গাইড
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
                  <h3 className="font-bold text-base">সম্পূর্ণ নিজস্ব ডিভাইস ডেটা ও ওপেন সোর্স</h3>
                </div>
                <p className="text-xs leading-relaxed text-[var(--muted-foreground)]">
                  কোনো ক্লাউড সার্ভার বা তৃতীয় পক্ষের ডেটাবেস ব্যবহার করা হয়নি। যে ডিভাইসে অ্যাপ
                  ইনস্টল করবেন, কেবল সেই ডিভাইসেই ডেটা জমা থাকবে। চাইলে যেকোনো সময় JSON ব্যাকআপ
                  নিতে বা GitHub থেকে সোর্স কোড যাচাই করতে পারবেন।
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
                      <Code2 className="h-4 w-4" />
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
        ভ্রমণ খাতা · MIT ওপেন সোর্স অ্যাপ ·{" "}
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
