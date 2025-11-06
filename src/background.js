// background.js (MV3 service worker)
const LOCAL_CIPHER_KEY = "katanaApiKey_enc"; // { iv: b64, ct: b64 }
const SESSION_AES_KEY = "sessionAesKey_raw"; // b64 raw 32 bytes
const LEGACY_PLAINTEXT_KEY = "katanaApiKey"; // for migration from old code

const te = new TextEncoder();
const td = new TextDecoder();

/** Get or create per-session AES-GCM key (raw bytes in session storage). */
async function getSessionAesKey() {
  // Try chrome.storage.session first (persists only for current browser session)
  try {
    const { [SESSION_AES_KEY]: rawB64 } = await chrome.storage.session.get(SESSION_AES_KEY);
    if (rawB64) return importAesKey(base64ToBytes(rawB64));

    // Create and save new per-session key
    const key = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    const raw = new Uint8Array(await crypto.subtle.exportKey("raw", key));
    await chrome.storage.session.set({ [SESSION_AES_KEY]: bytesToBase64(raw) });
    return key;
  } catch {
    // Fallback to in-memory (rarely needed)
    if (!globalThis.__memAesKey) {
      globalThis.__memAesKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
    }
    return globalThis.__memAesKey;
  }
}

function importAesKey(raw) {
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

function bytesToBase64(bytes) {
  let bin = "";
  bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin);
}
function base64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Encrypt plaintext using AES-GCM (returns {iv, ct} as base64). */
async function encryptString(plaintext) {
  const key = await getSessionAesKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, te.encode(plaintext));
  return { iv: bytesToBase64(iv), ct: bytesToBase64(new Uint8Array(ct)) };
}

/** Decrypt ciphertext bundle from storage. Throws if session key changed. */
async function decryptToString(bundle) {
  if (!bundle || !bundle.iv || !bundle.ct) throw new Error("Missing ciphertext");
  const key = await getSessionAesKey();
  const iv = base64ToBytes(bundle.iv);
  const ct = base64ToBytes(bundle.ct);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return td.decode(pt);
}

/** Storage helpers */
async function readCipherBundle() {
  const obj = await chrome.storage.local.get(LOCAL_CIPHER_KEY);
  return obj[LOCAL_CIPHER_KEY] || null;
}
async function writeCipherBundle(bundle) {
  await chrome.storage.local.set({ [LOCAL_CIPHER_KEY]: bundle });
}
async function removeCipherBundle() {
  await chrome.storage.local.remove(LOCAL_CIPHER_KEY);
}

/** Message API for sidepanel.js */
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    try {
      if (msg?.type === "key.exists") {
        const b = await readCipherBundle();
        sendResponse({ ok: true, exists: !!b });
      } else if (msg?.type === "key.set") {
        const { plaintext } = msg;
        if (!plaintext || !plaintext.trim()) throw new Error("Empty API key");
        const bundle = await encryptString(plaintext.trim());
        await writeCipherBundle(bundle);
        sendResponse({ ok: true });
      } else if (msg?.type === "key.get") {
        const bundle = await readCipherBundle();
        if (!bundle) return sendResponse({ ok: true, value: null });
        try {
          const key = await decryptToString(bundle);
          sendResponse({ ok: true, value: key });
        } catch (e) {
          // Session key changed -> ciphertext is now useless
          sendResponse({ ok: false, error: "SESSION_EXPIRED" });
        }
      } else if (msg?.type === "key.remove") {
        await removeCipherBundle();
        sendResponse({ ok: true });
      } else {
        sendResponse({ ok: false, error: "Unknown message" });
      }
    } catch (err) {
      sendResponse({ ok: false, error: String(err?.message || err) });
    }
  })();
  return true; // async
});

/** Migration on install/update: move any legacy plain-text or sync value to encrypted local. */
// Background service worker loaded
console.log('[Katana] background.js loaded for Amazon Import extension');
chrome.runtime.onInstalled.addListener(async () => {
  // 1) If there was anything in storage.sync, read & nuke it.
  try {
    const fromSync = await chrome.storage.sync.get(LEGACY_PLAINTEXT_KEY);
    if (fromSync && fromSync[LEGACY_PLAINTEXT_KEY]) {
      const k = String(fromSync[LEGACY_PLAINTEXT_KEY]);
      await chrome.storage.sync.remove(LEGACY_PLAINTEXT_KEY);
      if (k.trim()) {
        const bundle = await encryptString(k.trim());
        await writeCipherBundle(bundle);
      }
    }
  } catch { /* no-op if sync not available */ }

  // 2) If local still has legacy plain text, migrate it.
  const local = await chrome.storage.local.get(LEGACY_PLAINTEXT_KEY);
  if (local && local[LEGACY_PLAINTEXT_KEY]) {
    const k = String(local[LEGACY_PLAINTEXT_KEY]);
    await chrome.storage.local.remove(LEGACY_PLAINTEXT_KEY);
    if (k.trim()) {
      const bundle = await encryptString(k.trim());
      await writeCipherBundle(bundle);
    }
  }
});
