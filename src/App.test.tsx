import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { deviceStore } from "./lib/device-store";
import { encodeShareSnapshot } from "./lib/share-snapshot";

describe("App open-source showcase & on-device dashboard flows", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("renders open-source feature showcase and APK download CTA on /", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "ভ্রমণ খাতা" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Android APK ডাউনলোড করুন/i })).toHaveAttribute(
      "href",
      "/downloads/bhromon-khata.apk"
    );
    expect(screen.getByRole("link", { name: /সোর্স কোড \(GitHub\)/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ওয়েবে চালিয়ে দেখুন/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
  });

  it("opens /dashboard directly without login wall and loads sample trip locally with checklist tab", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "ভ্রমণের হিসাব রাখুন" })).toBeInTheDocument();
    const sampleBtn = await screen.findByRole("button", { name: /নমুনা ভ্রমণ দেখুন/i });
    await user.click(sampleBtn);

    expect(await screen.findByRole("heading", { name: "কক্সবাজার ট্রিপ" })).toBeInTheDocument();

    const checklistTab = screen.getByRole("tab", { name: "চেকলিস্ট" });
    await user.click(checklistTab);
    expect(await screen.findByText(/ভ্রমণ প্রস্তুতি ও প্যাকিং চেকলিস্ট/i)).toBeInTheDocument();
  });

  it("renders read-only /share snapshot page and imports trip into device storage", async () => {
    const user = userEvent.setup();
    const sampleTrip = deviceStore.loadSampleTrip();
    const bundle = deviceStore.getTripBundle(sampleTrip.id)!;
    const token = encodeShareSnapshot(bundle);
    localStorage.clear();

    window.history.pushState({}, "", `/share?d=${token}`);
    render(<App />);

    expect(await screen.findByRole("heading", { name: "কক্সবাজার ট্রিপ" })).toBeInTheDocument();
    const importBtn = screen.getByRole("button", { name: /আমার অ্যাপে সেভ করুন/i });
    await user.click(importBtn);

    expect(await screen.findByRole("heading", { name: "ভ্রমণের হিসাব রাখুন" })).toBeInTheDocument();
    expect(deviceStore.listTrips()).toHaveLength(1);
  });
});
