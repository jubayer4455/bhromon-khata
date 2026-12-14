# ভ্রমণ খাতা (TripMate) — ওপেন সোর্স অ্যান্ড্রয়েড, PWA ও ওয়েব অ্যাপ

বন্ধুদের ভ্রমণের খরচ, জমার হিসাব এবং কে কাকে কত টাকা দেবে তার স্বয়ংক্রিয় হিসাব রাখার **১০০% অফলাইন, অন-ডিভাইস ও ওপেন সোর্স** বাংলা অ্যাপ।

কোনো আলাদা সার্ভার, লগইন বা ডেটাবেস নেই—আপনি যে ডিভাইসে অ্যাপটি ব্যবহার বা ইনস্টল করবেন, সব ডেটা ও রসিদের ছবি কেবল সেই ডিভাইসের ভেতরেই (`IndexedDB` + `localStorage`) সুরক্ষিত থাকে।

## লাইভ ওয়েবসাইট ও ডাউনলোড
- **ওয়েবসাইট ও PWA:** [https://bhromon-khata.vercel.app](https://bhromon-khata.vercel.app)
- **সরাসরি ওয়েব হিসাবখাতা:** [https://bhromon-khata.vercel.app/dashboard](https://bhromon-khata.vercel.app/dashboard)
- **Android APK ডাউনলোড:** [https://bhromon-khata.vercel.app/downloads/bhromon-khata.apk](https://bhromon-khata.vercel.app/downloads/bhromon-khata.apk) অথবা [GitHub Releases](https://github.com/jubayer4455/bhromon-khata/releases)
- **লাইসেন্স:** [MIT License](LICENSE)

## বৈশিষ্ট্যসমূহ
- **সম্পূর্ণ বাংলা ইন্টারফেস ও অফলাইন ফন্ট:** স্থানীয়ভাবে বান্ডল করা `Hind Siliguri` ও `Noto Sans Bengali` ফন্ট, `৳` মুদ্রা (`toLocaleString("bn-BD")`) এবং বাংলা তারিখ
- **১০০% ডিভাইস-ভিত্তিক স্টোরেজ (No Database):** লগইন বা ক্লাউড ডেটাবেস ছাড়াই সম্পূর্ণ অফলাইনে চলে; রসিদের ছবিসহ পূর্ণ JSON ব্যাকআপ ও রিস্টোর সুবিধা
- **৫ ধরনের খরচ ভাগ:** সবাই সমান, নির্বাচিতরা, কাস্টম (৳), **শতাংশ (%)** এবং **অংশ/অনুপাত (`১x`, `২x`)**
- **স্মার্ট এন্ট্রি ও রসিদ ছবি:** বাংলা **ভয়েস-টু-এক্সপেন্স**, এক লাইনে দ্রুত পার্সিং, কুইক অ্যামাউন্ট চিপস, **বিদেশি মুদ্রা কনভার্টার** (INR/USD/THB/...) এবং কম্প্রেসড **রসিদ/বিল ছবি সংযুক্তি**
- **ভ্রমণ প্রস্তুতি চেকলিস্ট ও টেমপ্লেট:** ১-ক্লিক ট্যুর টেমপ্লেট এবং সাধারণ/সমুদ্র/পাহাড়/বিদেশ প্যাকিং চেকলিস্ট
- **অটো মীমাংসা, WhatsApp ও QR সিঙ্ক:** সর্বনিম্ন লেনদেনে কে কাকে কত দেবে, আংশিক/পূর্ণ পরিশোধ, নেটিভ Android ফাইল শেয়ার (`@capacitor/share`), PNG রিপোর্ট, CSV ডাউনলোড, এবং সার্ভার ছাড়াই **QR কোড / রিড-অনলি লিংক (`/share`)**
- **নিরাপত্তা ও ডার্ক মোড:** ঐচ্ছিক ৪-সংখ্যার প্রাইভেসি পিন লক, ডার্ক মোড, এবং iOS/Desktop-এর জন্য অফলাইন **PWA**

## লোকাল ডেভেলপমেন্ট ও Android APK বিল্ড

### ১. ওয়েব অ্যাপ চালানো
```bash
npm install
npm run dev       # ডেভ সার্ভার
npm run typecheck # TypeScript যাচাই
npm run test      # Vitest টেস্ট
npm run build     # ওয়েব ও PWA প্রোডাকশন বিল্ড
```

### ২. Android APK তৈরি (Capacitor + Gradle)
```bash
npm run build:android
npx cap sync android
cd android && ./gradlew assembleRelease
```

---
MIT License © 2026 [jubayer4455](https://github.com/jubayer4455/bhromon-khata)
