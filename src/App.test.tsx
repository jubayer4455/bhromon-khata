import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

describe("App open-source showcase & on-device dashboard flows", () => {
  beforeEach(() => {
    localStorage.clear();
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

  it("opens /dashboard directly without login wall and loads sample trip locally", async () => {
    const user = userEvent.setup();
    window.history.pushState({}, "", "/dashboard");
    render(<App />);

    expect(await screen.findByRole("heading", { name: "ভ্রমণের হিসাব রাখুন" })).toBeInTheDocument();
    const sampleBtn = await screen.findByRole("button", { name: /নমুনা ভ্রমণ দেখুন/i });
    await user.click(sampleBtn);

    expect(await screen.findByRole("heading", { name: "কক্সবাজার ট্রিপ" })).toBeInTheDocument();
  });
});
