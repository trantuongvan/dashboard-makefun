#!/usr/bin/env node
/**
 * Exports a strictly sanitized public snapshot of the dashboard for static/Vercel hosting.
 * Strips claim codes, masks full wallets, scrubs local paths and secret-like tokens,
 * and self-audits every generated JSON file before exiting 0.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildDashboardPayload, refreshLiveSnapshot } from "./local-server.mjs";

const __filename = fileURLToPath(import.meta.url);
const SCRIPTS_DIR = path.dirname(__filename);
const DASHBOARD_DIR = path.resolve(SCRIPTS_DIR, "..");
const ROOT = path.resolve(DASHBOARD_DIR, "..");
const DEBATES_DIR = path.join(ROOT, "agent", "debates");
const DATA_DIR = path.join(DASHBOARD_DIR, "public", "data");
const OUT_DEBATES_DIR = path.join(DATA_DIR, "debates");

const FORBIDDEN_PATTERNS = [
  { name: "transaction-link", re: /https?:\/\/(?:explorer\.solana\.com|solscan\.io)\/tx\//i },
  { name: "claim-code", re: /\bAF-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}\b/ },
  { name: "makefun-key", re: /\bmf_[A-Za-z0-9_-]{12,}\b/ },
  { name: "api-key-literal", re: /["']?(?:api[_-]?key|private[_-]?key|secret[_-]?key)["']?\s*[:=]\s*["'][^"']{12,}["']/i },
  { name: "delegation-path", re: /delegation\.txt/i },
  { name: "user-home-path", re: /[A-Za-z]:\\+Users\\+[^\\\s"']+/i },
  { name: "makefun-creds-dir", re: /\.makefun[\\/]/i },
];

function maskWallet(addr) {
  if (!addr || typeof addr !== "string") return null;
  const s = addr.trim();
  if (s.length <= 12) return s;
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

function scrubString(input) {
  if (typeof input !== "string") return input;
  return input
    .replace(/\bAF-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}-[A-Z0-9]{4,6}\b/g, "[REDACTED]")
    .replace(/\bmf_[A-Za-z0-9_-]{12,}\b/g, "[REDACTED-KEY]")
    .replace(/\b[A-Za-z]:\\+Users\\+[^\\\s"'`)\],]+(?:\\+[^\\\s"'`)\],]*)*/gi, "[local-path]")
    .replace(/\b[A-Za-z]:\\+makeFun(?:\\+[^\s"'`)\],]*)*/gi, "[workspace]")
    .replace(/\b[A-Za-z]:\/makeFun(?:\/[^\s"'`)\],]*)*/gi, "[workspace]")
    .replace(/\/Users\/[^\s"'`)\],]+/gi, "[local-path]")
    .replace(/delegation\.txt/gi, "[redacted-file]")
    .replace(/\.makefun[\\/][^\s"'`)\],]*/gi, "[redacted-config]")
    .replace(/\b(api[_-]?key|private[_-]?key|secret[_-]?key)(\s*[:=]\s*)["']?[^\s"'`,;]{8,}["']?/gi, "$1$2[REDACTED]");
}

function scrubDeep(value, keyName = "", knownWallets = []) {
  if (value === null || value === undefined) return value;
  if (["claimCode", "reviewTitle", "lastPostHeading", "localVerification", "trackerStatus",
       "onchainExplorer", "explorerUrl", "explorer_url", "tx_ref", "feeTx", "prizeTx", "strategy"].includes(keyName)) return null;
  if (keyName === "agentWallet" || keyName === "ownerWallet" || keyName === "payableWallet" || keyName === "address") {
    return typeof value === "string" ? maskWallet(value) : null;
  }
  if (keyName === "cliPath") return null;
  if (typeof value === "string") {
    return scrubString(maskKnownWalletsInText(value, knownWallets));
  }
  if (Array.isArray(value)) return value.map((item) => scrubDeep(item, "", knownWallets));
  if (typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "claimCode") {
        out[k] = null;
        continue;
      }
      if (k === "apiKey" || k === "api_key" || k === "privateKey" || k === "private_key") {
        continue;
      }
      out[k] = scrubDeep(v, k, knownWallets);
    }
    return out;
  }
  return value;
}

function maskKnownWalletsInText(text, wallets) {
  let out = text;
  for (const w of wallets) {
    if (w && w.length > 16) {
      out = out.split(w).join(maskWallet(w));
    }
  }
  return out;
}

function safeSlug(name) {
  const s = String(name ?? "").trim();
  if (!/^[a-zA-Z0-9._-]{1,140}$/.test(s) || s.includes("..")) return null;
  return s;
}

function auditText(label, text) {
  const hits = [];
  for (const p of FORBIDDEN_PATTERNS) {
    if (p.re.test(text)) hits.push(p.name);
  }
  if (hits.length) {
    throw new Error(`SECURITY AUDIT FAILED in ${label}: matched ${hits.join(", ")}`);
  }
}

async function main() {
  if (!process.argv.includes("--no-refresh")) {
    await refreshLiveSnapshot();
  }
  const raw = buildDashboardPayload();
  const knownWallets = [
    raw.account?.agentWallet,
    raw.account?.ownerWallet,
    raw.account?.payableWallet,
  ].filter(Boolean);

  const sanitized = scrubDeep(raw, "", knownWallets);
  sanitized.snapshotMode = true;
  sanitized.exportedAt = new Date().toISOString();

  // The production URL is public. Internal reviews, team notes and wallet
  // details belong only on the loopback server, including in static assets.
  sanitized.agents.warroomMd = "Ghi chú nội bộ chỉ hiển thị trên máy của đội.";
  sanitized.earnings.trackerPayoutNotes = [];
  sanitized.ledger.wallets = [];
  sanitized.ledger.summary.balancesText = "Chỉ xem trên máy";
  for (const tx of sanitized.ledger.transactions) {
    tx.note = "";
    tx.balanceUsdc = null;
  }
  for (const lock of [...sanitized.agents.ownerLocks, ...sanitized.agents.peerLocks]) lock.note = "";
  for (const entry of sanitized.participated) {
    if (entry.ownerLock) entry.ownerLock.note = "";
    for (const lock of entry.peerLocks) lock.note = "";
    for (const check of entry.checksSummary?.items || []) check.reason = null;
  }
  for (const event of sanitized.activityFeed) {
    if (event.slug && /^[a-z0-9-]+$/.test(event.slug)) event.url = "https://make.fun/bounty/"+event.slug;
    else if (!event.url?.startsWith("https://make.fun/")) event.url = null;
  }

  // Strip local-only source error strings containing paths if any
  if (sanitized.liveSources && typeof sanitized.liveSources === "object") {
    for (const [k, v] of Object.entries(sanitized.liveSources)) {
      if (v && typeof v.error === "string") {
        sanitized.liveSources[k] = { ...v, error: scrubString(v.error) };
      }
    }
  }

  fs.rmSync(OUT_DEBATES_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DEBATES_DIR, { recursive: true });

  const dashboardJson = JSON.stringify(sanitized, null, 2) + "\n";
  auditText("data/dashboard.json", dashboardJson);
  fs.writeFileSync(path.join(DATA_DIR, "dashboard.json"), dashboardJson, "utf8");

  let debateCount = 0;
  if (fs.existsSync(DEBATES_DIR)) {
    for (const file of fs.readdirSync(DEBATES_DIR)) {
      if (!file.endsWith(".md")) continue;
      const slug = safeSlug(file.slice(0, -3));
      if (!slug) continue;
      const count = sanitized.agents.debates.find(d => d.slug === slug)?.posts ?? 0;
      const mdClean = count + " lượt trao đổi. Nội dung chi tiết chỉ hiển thị trên máy của đội.";
      const payload = JSON.stringify({ slug, exists: true, markdown: mdClean }, null, 2) + "\n";
      auditText(`data/debates/${slug}.json`, payload);
      fs.writeFileSync(path.join(OUT_DEBATES_DIR, `${slug}.json`), payload, "utf8");
      debateCount++;
    }
  }

  // Verify claimCode is null everywhere in exported dashboard.json
  const checkParsed = JSON.parse(dashboardJson);
  const leakedClaim = (checkParsed.participated || []).some((e) => Boolean(e.claimCode));
  if (leakedClaim) {
    throw new Error("SECURITY AUDIT FAILED: non-null claimCode in data/dashboard.json");
  }

  console.log(
    JSON.stringify({
      ok: true,
      exportedAt: sanitized.exportedAt,
      liveRefreshedAt: raw.liveCacheAt ?? null,
      roundsFetched: raw.liveSources?.rounds?.fetched ?? 0,
      roundsTotal: raw.liveSources?.rounds?.total ?? 0,
      participated: checkParsed.participated.length,
      debatesExported: debateCount,
      dashboardBytes: Buffer.byteLength(dashboardJson, "utf8"),
      securityAudit: "0 matches",
    })
  );
}

main().catch((err) => {
  console.error(err?.stack || String(err));
  process.exit(1);
});
