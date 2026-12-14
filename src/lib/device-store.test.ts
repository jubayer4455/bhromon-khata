import { beforeEach, describe, expect, it } from "vitest";
import { calculateEqualShares, computeTripLedger } from "./balances";
import { buildTripCsv } from "./csv";
import { deviceStore } from "./device-store";
import { disablePinLock, enablePinLock, isPinLockEnabled, verifyPin } from "./pin-lock";
import { decodeShareSnapshot, encodeShareSnapshot } from "./share-snapshot";

describe("device-local ledger, backup/restore, and CRUD flows", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("persists trips locally per device, handles backup/restore, and keeps zero-sum math", () => {
    const trip = deviceStore.createTripWithFriends({
      title: "সাজেক ট্যুর",
      destination: "সাজেক ভ্যালি",
      start_date: "2026-12-20",
      end_date: "2026-12-23",
      budget: 15000,
      friendNames: ["রাহিম", "করিম", "সাকিব", "নাফিস"],
    });

    const bundleInit = deviceStore.getTripBundle(trip.id)!;
    expect(bundleInit.friends).toHaveLength(4);
    const [f1, f2, f3, f4] = bundleInit.friends;

    deviceStore.saveExpenseWithShares({
      tripId: trip.id,
      title: "চাঁদের গাড়ি ভাড়া",
      place: "দীঘিনালা",
      category: "transport",
      amount: 4000,
      paid_by: "fund",
      split_type: "equal",
      spent_on: "2026-12-20",
      note: null,
      shares: calculateEqualShares(4000, [f1.id, f2.id, f3.id, f4.id]),
    });

    deviceStore.saveExpenseWithShares({
      tripId: trip.id,
      title: "রিসোর্ট বুকিং",
      place: "রুইলুই পাড়া",
      category: "hotel",
      amount: 3000,
      paid_by: f1.id,
      split_type: "selected",
      spent_on: "2026-12-21",
      note: null,
      shares: calculateEqualShares(3000, [f1.id, f2.id, f3.id]),
    });

    deviceStore.saveExpenseWithShares({
      tripId: trip.id,
      title: "বাঁশ চিকেন ডিনার",
      place: "হেলিপ্যাড",
      category: "food",
      amount: 1200,
      paid_by: f2.id,
      split_type: "custom",
      spent_on: "2026-12-21",
      note: "কাস্টম ভাগ",
      shares: [
        { friend_id: f1.id, share_amount: 300 },
        { friend_id: f2.id, share_amount: 400 },
        { friend_id: f3.id, share_amount: 250 },
        { friend_id: f4.id, share_amount: 250 },
      ],
    });

    const c1 = deviceStore.saveContribution({
      tripId: trip.id,
      friend_id: f1.id,
      amount: 2000,
      received_on: "2026-12-19",
      note: "বিকাশ",
    });
    deviceStore.saveContribution({
      tripId: trip.id,
      friend_id: f2.id,
      amount: 2500,
      received_on: "2026-12-19",
      note: null,
    });
    deviceStore.saveContribution({
      tripId: trip.id,
      friend_id: f4.id,
      amount: 1500,
      received_on: "2026-12-20",
      note: null,
    });

    deviceStore.saveContribution({
      contributionId: c1.id,
      tripId: trip.id,
      friend_id: f1.id,
      amount: 2500,
      received_on: "2026-12-19",
      note: "আপডেট",
    });

    const bundle = deviceStore.getTripBundle(trip.id)!;
    const ledger = computeTripLedger({
      friends: bundle.friends,
      expenses: bundle.expenses,
      shares: bundle.shares,
      contributions: bundle.contributions,
      settlements: bundle.settlements,
    });

    expect(ledger.totalExpenses).toBe(8200);
    expect(ledger.totalContributions).toBe(6500);
    expect(ledger.cashInHand).toBe(2500);
    expect(ledger.totalBalanceSumCheck).toBe(0);

    for (const s of ledger.suggestions) {
      deviceStore.createSettlement({
        tripId: trip.id,
        from_friend_id: s.fromFriendId,
        to_friend_id: s.toFriendId,
        amount: s.amount,
        settled_on: "2026-12-23",
      });
    }

    const settledBundle = deviceStore.getTripBundle(trip.id)!;
    const settledLedger = computeTripLedger({
      friends: settledBundle.friends,
      expenses: settledBundle.expenses,
      shares: settledBundle.shares,
      contributions: settledBundle.contributions,
      settlements: settledBundle.settlements,
    });

    expect(settledLedger.cashInHand).toBe(0);
    expect(settledLedger.suggestions).toHaveLength(0);
    expect(settledLedger.totalBalanceSumCheck).toBe(0);

    // Export JSON backup -> clear device -> restore JSON backup
    const backup = deviceStore.exportBackupJson();
    deviceStore.clearAllData();
    expect(deviceStore.listTrips()).toHaveLength(0);
    const restoredCount = deviceStore.importBackupJson(backup, "replace");
    expect(restoredCount).toBe(1);
    expect(deviceStore.listTrips()).toHaveLength(1);

    const csv = buildTripCsv(settledBundle);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("সাজেক ট্যুর");
  });

  it("supports trip checklists, serverless share snapshot encoding/import, and PIN lock", async () => {
    const trip = deviceStore.createTripWithFriends({
      title: "সিলেট ভ্রমণ",
      destination: "জাফলং",
      start_date: "2026-12-25",
      end_date: "2026-12-27",
      budget: 12000,
      friendNames: ["রাহিম", "করিম"],
    });

    const addedCount = deviceStore.applyChecklistPreset(trip.id, "general");
    expect(addedCount).toBeGreaterThan(0);

    const customItem = deviceStore.addChecklistItem(trip.id, "ক্যামেরা ব্যাটারি", "packing");
    expect(customItem.completed).toBe(false);
    deviceStore.toggleChecklistItem(customItem.id);
    const afterToggle = deviceStore.getTripBundle(trip.id)!;
    expect(afterToggle.checklist.find((i) => i.id === customItem.id)?.completed).toBe(true);
    deviceStore.deleteChecklistItem(customItem.id);

    const token = encodeShareSnapshot(afterToggle);
    const decoded = decodeShareSnapshot(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.trip.title).toBe("সিলেট ভ্রমণ");

    const imported = deviceStore.importPublicSummaryAsNewTrip(decoded!);
    expect(imported.id).not.toBe(trip.id);
    expect(deviceStore.listTrips()).toHaveLength(2);

    disablePinLock();
    expect(isPinLockEnabled()).toBe(false);
    await enablePinLock("2580");
    expect(isPinLockEnabled()).toBe(true);
    expect(await verifyPin("2580")).toBe(true);
    expect(await verifyPin("0000")).toBe(false);
    disablePinLock();
  });
});
