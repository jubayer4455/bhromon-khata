import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { deviceStore } from "./lib/device-store";
import { queryClient } from "./lib/query-client";
import { encodeShareSnapshot } from "./lib/share-snapshot";

describe("Zubro Cost showcase & dual-mode on-device app flows", () => {
  beforeEach(() => {
    queryClient.clear();
    localStorage.clear();
    sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("renders Zubro Cost open-source showcase and APK download CTA on /", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Zubro Cost" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Android APK ডাউনলোড করুন/i })).toHaveAttribute(
      "href",
      "/downloads/zubro-cost.apk"
    );
    expect(screen.getByRole("link", { name: /সোর্স কোড \(GitHub\)/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ওয়েবে চালিয়ে দেখুন/i })).toHaveAttribute(
      "href",
      "/dashboard"
    );
  });

  it("opens Personal Pocket view by default on /dashboard and switches cleanly to Tour mode", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(
      await screen.findByText(/আমার বর্তমান পকেট ও অ্যাকাউন্ট/i)
    ).toBeInTheDocument();

    const samplePersonalBtn = await screen.findByRole("button", { name: /নমুনা হিসাব দেখুন/i });
    await user.click(samplePersonalBtn);
    expect(
      await screen.findAllByText(/বিকাশ থেকে ৫,০০০ টাকা ভাঙলাম/i)
    ).not.toHaveLength(0);

    // Switch via App Navigation to Trips mode
    const tourNavBtns = screen.getAllByRole("button", { name: /ট্যুর/i });
    await user.click(tourNavBtns[0]);

    expect(await screen.findByRole("heading", { name: "ভ্রমণের হিসাব রাখুন" })).toBeInTheDocument();
    const sampleTripBtn = await screen.findByRole("button", { name: /নমুনা ভ্রমণ দেখুন/i });
    await user.click(sampleTripBtn);

    expect(await screen.findByRole("heading", { name: "কক্সবাজার ট্রিপ" })).toBeInTheDocument();
  });

  it("renders read-only /share snapshot page and imports trip directly into Tour mode", async () => {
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

    expect(
      await screen.findByRole("heading", { name: "ভ্রমণের হিসাব রাখুন" }, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(deviceStore.listTrips()).toHaveLength(1);
  });
});
