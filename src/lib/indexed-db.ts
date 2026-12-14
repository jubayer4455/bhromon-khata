const DB_NAME = "bhromon_khata_idb";
const DB_VERSION = 1;
const STORE_KV = "kv";
const STORE_RECEIPTS = "receipts";
const SNAPSHOT_KEY = "device_db_v1";

// In-memory fallback when IndexedDB is unavailable (e.g., jsdom tests)
const memoryReceipts = new Map<string, string>();
let memorySnapshot: unknown = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== "undefined";
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_KV)) {
        db.createObjectStore(STORE_KV);
      }
      if (!db.objectStoreNames.contains(STORE_RECEIPTS)) {
        db.createObjectStore(STORE_RECEIPTS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
  });
}

export async function idbPutDbSnapshot(snapshot: unknown): Promise<void> {
  memorySnapshot = snapshot;
  if (!hasIndexedDb()) return;
  try {
    await runTx(STORE_KV, "readwrite", (s) => s.put(snapshot, SNAPSHOT_KEY));
  } catch {
    // Graceful fallback if IndexedDB quota/context fails
  }
}

export async function idbGetDbSnapshot(): Promise<unknown | null> {
  if (!hasIndexedDb()) return memorySnapshot;
  try {
    const val = await runTx<unknown>(STORE_KV, "readonly", (s) => s.get(SNAPSHOT_KEY));
    return val ?? null;
  } catch {
    return memorySnapshot;
  }
}

export async function saveReceiptImage(receiptId: string, dataUrl: string): Promise<void> {
  memoryReceipts.set(receiptId, dataUrl);
  if (!hasIndexedDb()) return;
  try {
    await runTx(STORE_RECEIPTS, "readwrite", (s) => s.put(dataUrl, receiptId));
  } catch {
    // ignore
  }
}

export async function getReceiptImage(receiptId: string): Promise<string | null> {
  const cached = memoryReceipts.get(receiptId);
  if (cached) return cached;
  if (!hasIndexedDb()) return null;
  try {
    const val = await runTx<string | undefined>(STORE_RECEIPTS, "readonly", (s) =>
      s.get(receiptId)
    );
    if (typeof val === "string") {
      memoryReceipts.set(receiptId, val);
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

export async function deleteReceiptImage(receiptId: string): Promise<void> {
  memoryReceipts.delete(receiptId);
  if (!hasIndexedDb()) return;
  try {
    await runTx(STORE_RECEIPTS, "readwrite", (s) => s.delete(receiptId));
  } catch {
    // ignore
  }
}

export async function getReceiptsMap(ids: string[]): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (const id of ids) {
    const img = await getReceiptImage(id);
    if (img) result[id] = img;
  }
  return result;
}

export async function clearAllIdb(): Promise<void> {
  memoryReceipts.clear();
  memorySnapshot = null;
  if (!hasIndexedDb()) return;
  try {
    await runTx(STORE_KV, "readwrite", (s) => s.clear());
    await runTx(STORE_RECEIPTS, "readwrite", (s) => s.clear());
  } catch {
    // ignore
  }
}
