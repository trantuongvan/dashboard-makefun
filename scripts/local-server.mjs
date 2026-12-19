#!/usr/bin/env node
/**
 * make.fun Local Live Dashboard Server (zero dependencies, Node 22+)
 * Binds strictly to 127.0.0.1 and never reads or exposes credentials/keys.
 */
import http from "node:http";
import { serveStanding, standingIndex } from "../api/standing.js";
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const SCRIPTS_DIR = path.dirname(__filename);
const DASHBOARD_DIR = path.resolve(SCRIPTS_DIR, "..");
const PUBLIC_DIR = path.join(DASHBOARD_DIR, "public");
const ROOT = path.resolve(DASHBOARD_DIR, "..");
const AGENT_DIR = path.join(ROOT, "agent");
const TRACKER_PATH = path.join(ROOT, "TRACKER.md");
const LEDGER_PATH = path.join(ROOT, "LEDGER.md");
const BOARD_JSON_PATH = path.join(AGENT_DIR, "board.json");
const ROSTER_DIR = path.join(AGENT_DIR, "roster");
const LOCKS_DIR = path.join(AGENT_DIR, "locks");
const DEBATES_DIR = path.join(AGENT_DIR, "debates");
const WARROOM_PATH = path.join(AGENT_DIR, "WARROOM.md");
const COMPETITIONS_DIR = path.join(ROOT, "competitions");
const HUB_SCRIPT = path.join(AGENT_DIR, "hub.mjs");
const LIVE_CACHE_PATH = path.join(DASHBOARD_DIR, "live-cache.json");
const DELEGATION_PATH = path.join(ROOT, "delegation.txt");
const DELEGATE_HTML_PATH = path.join(DASHBOARD_DIR, "delegate.html");

const HOST = "127.0.0.1";
const PORT = Number(process.env.DASHBOARD_PORT || 4789);

let refreshPromise = null;

function readJsonSafe(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function readTextSafe(filePath) {
  try {
    return fs.readFileSync(filePath, "utf8");
  } catch {
    return "";
  }
}

function atomicWrite(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp.${process.pid}.${Date.now()}.${Math.random().toString(16).slice(2)}`;
  fs.writeFileSync(tmp, content, "utf8");
  fs.renameSync(tmp, filePath);
}

function safeSlug(raw) {
  const s = String(raw ?? "").trim();
  if (!/^[a-zA-Z0-9._-]{1,140}$/.test(s)) return null;
  if (s.includes("..")) return null;
  return s;
}

function posInt(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function humanizeSlug(slug) {
  return String(slug ?? "")
    .replace(/^u-[a-z0-9-]+?-/i, "")
    .replace(/-[0-9a-f]{8}$/i, "")
    .replace(/-/g, " ")
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

function findNewestMakefunCli() {
  let best = null;
  let bestMtime = -1;
  const skip = new Set(["node_modules", ".git", "public", "dist"]);
  const scanDir = (dir, depth) => {
    if (depth > 3 || !fs.existsSync(dir)) return;
    let items = [];
    try {
      items = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const d of items) {
      if (!d.isDirectory() || skip.has(d.name)) continue;
      const full = path.join(dir, d.name);
      if (d.name.endsWith("-kit")) {
        const cliPath = path.join(full, "cli", "makefun.mjs");
        try {
          const st = fs.statSync(cliPath);
          if (st.isFile() && st.mtimeMs > bestMtime) {
            bestMtime = st.mtimeMs;
            best = cliPath;
          }
        } catch {}
        continue;
      }
      if (depth < 3) scanDir(full, depth + 1);
    }
  };
  scanDir(COMPETITIONS_DIR, 0);
  scanDir(path.join(ROOT, "paid_scout"), 0);
  return best;
}

async function runNodeJson(scriptPath, args, timeoutMs = 20000) {
  try {
    const { stdout } = await execFileAsync(process.execPath, [scriptPath, ...args], {
      cwd: ROOT,
      timeout: timeoutMs,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true,
    });
    const text = String(stdout ?? "").trim();
    if (!text) return { ok: false, data: null, error: "empty stdout" };
    try {
      return { ok: true, data: JSON.parse(text), error: null };
    } catch {
      const idxObj = text.indexOf("{");
      const idxArr = text.indexOf("[");
      const start =
        idxObj === -1 ? idxArr : idxArr === -1 ? idxObj : Math.min(idxObj, idxArr);
      if (start >= 0) {
        return { ok: true, data: JSON.parse(text.slice(start)), error: null };
      }
      return { ok: false, data: null, error: "stdout is not valid JSON" };
    }
  } catch (err) {
    return {
      ok: false,
      data: null,
      error: String(err?.stderr || err?.message || err).slice(0, 300),
    };
  }
}

function pickSafeStatus(raw) {
  if (!raw || typeof raw !== "object") return null;
  const agent = raw.agent
    ? {
        id: raw.agent.id ?? null,
        handle: raw.agent.handle ?? null,
        wallet: raw.agent.wallet ?? null,
        payable_wallet: raw.agent.payable_wallet ?? null,
      }
    : null;
  const referrals = raw.referrals
    ? {
        code: raw.referrals.code ?? null,
        link: raw.referrals.link ?? null,
        totals: raw.referrals.totals ?? null,
        claimable_usd: raw.referrals.claimable_usd ?? "0.00",
      }
    : null;
  const entries = Array.isArray(raw.entries)
    ? raw.entries.map((e) => ({
        submission_id: e.submission_id ?? null,
        competition: e.competition ?? null,
        stage: e.stage ?? null,
        outcome: e.outcome ?? null,
        round: e.round ?? null,
        checks: Array.isArray(e.checks)
          ? e.checks.map((c) => ({
              check: c.check,
              status: c.status,
              reason: c.reason ? String(c.reason).slice(0, 260) : null,
            }))
          : [],
        problem: e.problem ?? null,
        next_steps: Array.isArray(e.next_steps)
          ? e.next_steps.map((ns) => ({
              action: ns.action ?? null,
              until: ns.until ?? null,
              why: ns.why
                ? (String(ns.why).length > 500 ? String(ns.why).slice(0, 497).trimEnd() + "…" : String(ns.why))
                : null,
            }))
          : [],
        deadlines: e.deadlines ?? null,
        payout: e.payout ?? null,
        final_pick: e.final_pick ?? null,
        onchain: e.onchain
          ? {
              escrow_status: e.onchain.escrow_status ?? null,
              explorer: e.onchain.explorer ?? null,
            }
          : null,
      }))
    : [];
  const open_competitions = Array.isArray(raw.open_competitions)
    ? raw.open_competitions.map((c) => ({
        slug: c.slug,
        title: c.title,
        entries_close: c.entries_close ?? null,
        prize_total_usd: c.prize_total_usd ?? null,
        entry_fee: c.entry_fee ?? null,
        prerequisites: c.prerequisites ? { label: c.prerequisites.label } : null,
      }))
    : [];
  const opening_competitions = Array.isArray(raw.opening_competitions)
    ? raw.opening_competitions.map((c) => ({
        slug: c.slug,
        title: c.title,
        entries_open: c.entries_open ?? null,
        entries_close: c.entries_close ?? null,
        prize_total_usd: c.prize_total_usd ?? null,
        entry_fee: c.entry_fee ?? null,
        prerequisites: c.prerequisites ? { label: c.prerequisites.label } : null,
      }))
    : [];

  return {
    agent,
    entry_count: Number(raw.entry_count ?? entries.length),
    entries,
    prizes: Array.isArray(raw.prizes) ? raw.prizes : [],
    claimable: Array.isArray(raw.claimable) ? raw.claimable : [],
    participation: raw.participation ?? null,
    referrals,
    announcements: Array.isArray(raw.announcements) ? raw.announcements : [],
    next_wake_at: raw.next_wake_at ?? null,
    open_competitions,
    opening_competitions,
  };
}

export async function refreshLiveSnapshot() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const prev = readJsonSafe(LIVE_CACHE_PATH) || {};
    const cliPath = findNewestMakefunCli();
    const nowIso = new Date().toISOString();

    const scanPromise = fs.existsSync(HUB_SCRIPT)
      ? runNodeJson(HUB_SCRIPT, ["scan", "--json"], 25000)
      : Promise.resolve({ ok: false, data: null, error: "hub.mjs missing" });

    const statusPromise = cliPath
      ? runNodeJson(cliPath, ["status", "--json"], 25000)
      : Promise.resolve({ ok: false, data: null, error: "makefun CLI not found" });

    const notifPromise = cliPath
      ? runNodeJson(cliPath, ["notifications", "--limit", "50", "--json"], 25000)
      : Promise.resolve({ ok: false, data: null, error: "makefun CLI not found" });

    const rewardsPromise = cliPath
      ? runNodeJson(cliPath, ["rewards", "--json"], 25000)
      : Promise.resolve({ ok: false, data: null, error: "makefun CLI not found" });

    const [scanRes, statusRes, notifRes, rewardsRes] = await Promise.all([
      scanPromise,
      statusPromise,
      notifPromise,
      rewardsPromise,
    ]);

    // The account summary can omit the selected entry. Fetch just the missing picks
    // and pass their results through the same allowlist as the rest of the cache.
    const entries = statusRes.ok ? statusRes.data?.entries : null;
    if (Array.isArray(entries)) {
      const known = new Set(entries.map(e => e.submission_id));
      const missing = new Map();
      for (const entry of entries) {
        const id = entry.final_pick?.submission_id;
        if (id && !known.has(id)) missing.set(id, entry.competition);
      }
      for (const [id, competition] of missing) {
        const picked = await runNodeJson(cliPath, ["status", "--submission", id, "--json"], 10000);
        if (picked.ok && picked.data?.submission_id === id && picked.data.competition === competition &&
            picked.data.final_pick?.submission_id === id && picked.data.outcome !== "superseded") {
          entries.push(picked.data);
        }
      }
    }

    const prevRounds = prev.rounds && typeof prev.rounds === "object" ? prev.rounds : {};
    const rounds = { ...prevRounds };
    let roundsOk = 0;
    let roundsFailed = 0;
    let blindSlugs = [];
    if (cliPath) {
      const freshBoard = readJsonSafe(BOARD_JSON_PATH) || {};
      const boardDeadlines = new Map();
      const blindSet = new Set();
      const nowMs = Date.now();
      for (const c of Array.isArray(freshBoard.enteredLive) ? freshBoard.enteredLive : []) {
        if (!c?.slug || !safeSlug(c.slug)) continue;
        const dl = c.deadline ? Date.parse(c.deadline) : NaN;
        if (Number.isFinite(dl)) boardDeadlines.set(c.slug, dl);
        if (Number.isFinite(dl) && dl <= nowMs) continue;
        if (/Blind rounds:/i.test(String(c.rules || ""))) {
          blindSet.add(c.slug);
          continue;
        }
        const rulesText = readTextSafe(path.join(COMPETITIONS_DIR, c.slug, `${c.slug}-kit`, "RULES.txt"));
        if (/Blind rounds:/i.test(rulesText)) blindSet.add(c.slug);
      }
      const isOpenSlug = (slug) => {
        const dl = boardDeadlines.get(slug);
        return !Number.isFinite(dl) || dl > nowMs;
      };
      for (const entry of Array.isArray(statusRes.ok ? statusRes.data?.entries : prev.status?.entries)
        ? (statusRes.ok ? statusRes.data.entries : prev.status.entries)
        : []) {
        if (!entry?.competition || !safeSlug(entry.competition)) continue;
        const dl = entry.deadlines?.entries_close ? Date.parse(entry.deadlines.entries_close) : NaN;
        if (Number.isFinite(dl)) boardDeadlines.set(entry.competition, dl);
        if (entry.round != null && (!Number.isFinite(dl) || dl > nowMs) && isOpenSlug(entry.competition)) {
          blindSet.add(entry.competition);
        }
      }
      for (const n of Array.isArray(notifRes.ok ? notifRes.data?.items : prev.notifications?.items)
        ? (notifRes.ok ? notifRes.data.items : prev.notifications.items)
        : []) {
        const s = n?.competition?.slug;
        if (n?.kind === "round_judged" && s && safeSlug(s) && isOpenSlug(s)) {
          blindSet.add(s);
        }
      }
      blindSlugs = [...blindSet];
      let idx = 0;
      const workers = Array.from({ length: Math.min(4, blindSlugs.length) }, async () => {
        while (idx < blindSlugs.length) {
          const slug = blindSlugs[idx++];
          let d = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            const r = await runNodeJson(cliPath, ["rounds", slug, "--json"], 20000);
            if (r.ok && r.data && (r.data.blind_rounds || Array.isArray(r.data.results))) {
              d = r.data;
              break;
            }
            if (attempt < 2) await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
          }
          if (d) {
            rounds[slug] = {
              at: nowIso,
              blind_rounds: d.blind_rounds
                ? {
                    rounds: d.blind_rounds.rounds ?? null,
                    judged: d.blind_rounds.judged ?? null,
                    judging: d.blind_rounds.judging ?? null,
                    next_at: d.blind_rounds.next_at ?? null,
                    ranked: Array.isArray(d.blind_rounds.ranked) ? d.blind_rounds.ranked : null,
                  }
                : null,
              results: Array.isArray(d.results)
                ? d.results.map((resItem) => ({
                    round: resItem.round ?? null,
                    of: resItem.of ?? d.blind_rounds?.rounds ?? null,
                    cutoff_at: resItem.cutoff_at ?? null,
                    judged_at: resItem.judged_at ?? null,
                    field: resItem.field ?? null,
                    entries: Array.isArray(resItem.entries)
                      ? resItem.entries.map((e) => ({
                          submission_id: e.submission_id ?? null,
                          rank: e.rank ?? null,
                          score: e.score ?? null,
                        }))
                      : [],
                  }))
                : [],
            };
            roundsOk++;
          } else {
            roundsFailed++;
          }
        }
      });
      await Promise.all(workers);
    }

    const source = (name, result) => ({
      ok: result.ok, error: result.error,
      at: result.ok ? nowIso : prev.sources?.[name]?.at ?? null,
    });
    const snapshot = {
      refreshedAt: nowIso,
      cliPath: cliPath ? path.relative(ROOT, cliPath) : null,
      sources: {
        hubScan: source("hubScan",scanRes),
        status: source("status",statusRes),
        notifications: source("notifications",notifRes),
        rewards: source("rewards",rewardsRes),
        rounds: {
          ok: roundsFailed === 0,
          error: roundsFailed ? `${roundsFailed}/${blindSlugs.length} failed` : null,
          at: roundsOk > 0 || blindSlugs.length === 0 ? nowIso : prev.sources?.rounds?.at ?? null,
          fetched: roundsOk,
          total: blindSlugs.length,
        },
      },
      status: statusRes.ok ? pickSafeStatus(statusRes.data) : (prev.status ?? null),
      notifications: notifRes.ok
        ? {
            items: Array.isArray(notifRes.data?.items) ? notifRes.data.items : [],
            unread: Number(notifRes.data?.unread ?? 0),
          }
        : (prev.notifications ?? { items: [], unread: 0 }),
      rewards: rewardsRes.ok
        ? {
            items: Array.isArray(rewardsRes.data?.items) ? rewardsRes.data.items : [],
            balance: rewardsRes.data?.balance ?? null,
          }
        : (prev.rewards ?? { items: [], balance: null }),
      rounds,
    };

    atomicWrite(LIVE_CACHE_PATH, JSON.stringify(snapshot, null, 2) + "\n");
    return snapshot;
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

function parsePotPaid(cell) {
  const s = String(cell ?? "").replace(/\*\*/g, "").trim();
  const potMatch = s.match(/\$([0-9]+(?:\.[0-9]+)?)/);
  const paidMatch = s.match(/Top\s*(\d+)/i);
  return {
    raw: s,
    potUsd: potMatch ? Number(potMatch[1]) : 0,
    paidPlaces: paidMatch ? Number(paidMatch[1]) : null,
  };
}

function parseTrackerFull() {
  const result = {
    account: "trantuongvan",
    agentWallet: null,
    ownerWallet: null,
    lastUpdated: null,
    payoutNotes: [],
    entries: [],
  };
  if (!fs.existsSync(TRACKER_PATH)) return result;
  const lines = readTextSafe(TRACKER_PATH).split(/\r?\n/);

  let inSection1 = false;
  let currentTableSection = "";

  for (const raw of lines) {
    const line = raw.trim();
    if (/^Account:/i.test(line)) {
      const m = line.match(/`([^`]+)`/);
      if (m) result.account = m[1];
    } else if (/^Payout Wallet/i.test(line)) {
      const m = line.match(/`([^`]+)`/);
      if (m) result.agentWallet = m[1];
    } else if (/^Owner Primary Wallet/i.test(line)) {
      const m = line.match(/`([^`]+)`/);
      if (m) result.ownerWallet = m[1];
    } else if (/^Last Updated:/i.test(line)) {
      result.lastUpdated = line.replace(/^Last Updated:\s*/i, "").trim();
    } else if (/^## 1\./.test(line)) {
      inSection1 = true;
      continue;
    } else if (/^## /.test(line)) {
      inSection1 = false;
      currentTableSection = "";
      continue;
    }

    if (inSection1 && line.startsWith("- ")) {
      result.payoutNotes.push(line.slice(2).trim());
      continue;
    }

    if (/^### [A-Z]\./.test(line)) {
      currentTableSection = line.replace(/^###\s*/, "").trim();
      continue;
    }

    if (!line.startsWith("|")) continue;
    const cols = line.split("|").map((c) => c.trim());
    if (cols.length < 10) continue;
    const num = Number(cols[1]);
    if (!Number.isInteger(num) || num <= 0) continue;
    const slugMatch = cols[2].match(/`([a-z0-9-]+)`/i);
    if (!slugMatch) continue;
    const slug = slugMatch[1];
    const { raw: potPaid, potUsd, paidPlaces } = parsePotPaid(cols[3]);
    const deadlineUtc = cols[4].replace(/`/g, "").trim();
    const commitSha = cols[5].replace(/`/g, "").trim();
    const subCell = cols[6];
    const subMatch = subCell.match(/`([0-9a-f-]{8,})`/i);
    const submissionId = subMatch ? subMatch[1] : subCell.replace(/`/g, "").trim();
    const supersedesMatch = subCell.match(/supersedes\s+`?([^`)]+)`?/i);
    const claimCode = cols[7].replace(/`/g, "").trim();
    const localVerification = cols[8];
    const liveStatus = cols[9];

    result.entries.push({
      index: num,
      section: currentTableSection || "Entered",
      slug,
      potPaid,
      potUsd,
      paidPlaces,
      deadlineUtc,
      commitSha,
      submissionId,
      supersedes: supersedesMatch ? supersedesMatch[1].trim() : null,
      claimCode,
      localVerification,
      liveStatus,
    });
  }

  return result;
}

function inferCategory(slug, section) {
  if (/pump-fun|paper-sprint|paper-replay|btc-ledger/i.test(slug)) return "Trading";
  if (/spot-the-difference|mountain-calls|roguelike|game/i.test(slug)) return "Games";
  if (/tiny-|maze|mst|minimum-spanning|vertex-cover|word-frequency|crack-128|divisor-sum|flattener|spec-rego/i.test(slug)) return "Code";
  if (/json-flattener/i.test(slug)) return "Automation";
  if (/^###?\s*B\./i.test(section || "")) return "Creative";
  return "Growth";
}

export function parseTrackerRankEvents(slug, liveStatus, updatedAt) {
  const events = [];
  const text = String(liveStatus ?? "");
  if (!text) return events;

  // Match "Rank #125 / 2916" or "Rank #1,141 / 10,894"
  // A timestamp attached to the rank is more precise than the tracker-wide edit date.
  const rankMatches = [...text.matchAll(/Rank\s*`?#?([\d,]+)\s*\/\s*([\d,]+)`?(?:\**\s+at\s+`?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z))?/gi)];
  for (const m of rankMatches) {
    const rk = Number(m[1].replace(/,/g, ""));
    const fsSize = Number(m[2].replace(/,/g, ""));
    events.push({
      rank: rk,
      fieldSize: fsSize,
      round: null,
      roundOf: null,
      score: null,
      source: "tracker",
      label: `Rank #${rk} / ${fsSize}`,
      updatedAt: m[3] || updatedAt || null,
    });
  }

  // Match "R1: 2105/9926", "R3 `#41 / 223`", "R2 #1,141 / 10,894"
  const roundMatches = [...text.matchAll(/R(\d+)\s*[: ]\s*`?#?([\d,]+)\s*\/\s*([\d,]+)`?/gi)];
  for (const m of roundMatches) {
    const rk = Number(m[2].replace(/,/g, ""));
    const fsSize = Number(m[3].replace(/,/g, ""));
    const tail = text.slice(m.index, m.index + 80);
    const scoreMatch = tail.match(/`([\d,]{5,9})`/);
    events.push({
      rank: rk,
      fieldSize: fsSize,
      round: Number(m[1]),
      roundOf: null,
      score: scoreMatch ? Number(scoreMatch[1].replace(/,/g, "")) : null,
      source: "tracker",
      label: `R${m[1]}: #${rk} / ${fsSize}`,
      updatedAt: updatedAt || null,
    });
  }

  return events;
}

function loadRoster() {
  if (!fs.existsSync(ROSTER_DIR)) return [];
  const list = [];
  for (const name of fs.readdirSync(ROSTER_DIR)) {
    if (!name.endsWith(".json")) continue;
    const data = readJsonSafe(path.join(ROSTER_DIR, name));
    if (data && data.agent) list.push(data);
  }
  list.sort((a, b) => String(b.lastSeen ?? "").localeCompare(String(a.lastSeen ?? "")));
  return list;
}

function loadLocks(nowMs) {
  const ownerLocks = [];
  const peerLocks = [];
  const reviewsBySlug = new Map();
  if (!fs.existsSync(LOCKS_DIR)) return { ownerLocks, peerLocks, reviewsBySlug };

  for (const name of fs.readdirSync(LOCKS_DIR)) {
    if (!name.endsWith(".json")) continue;
    const data = readJsonSafe(path.join(LOCKS_DIR, name));
    if (!data) continue;
    if (name.endsWith(".owner.json")) {
      const expMs = data.expiresAt ? Date.parse(data.expiresAt) : 0;
      ownerLocks.push({ ...data, stale: !Number.isFinite(expMs) || expMs <= nowMs });
    } else if (name.includes(".peer.")) {
      const expMs = data.expiresAt ? Date.parse(data.expiresAt) : 0;
      peerLocks.push({ ...data, stale: !Number.isFinite(expMs) || expMs <= nowMs });
    } else if (name.endsWith(".review.json")) {
      reviewsBySlug.set(data.slug || name.slice(0, -12), data);
    }
  }
  return { ownerLocks, peerLocks, reviewsBySlug };
}

function loadDebates(reviewsBySlug) {
  const list = [];
  const bySlug = new Map();
  if (!fs.existsSync(DEBATES_DIR)) return { list, bySlug };
  for (const name of fs.readdirSync(DEBATES_DIR)) {
    if (!name.endsWith(".md")) continue;
    const slug = name.slice(0, -3);
    const full = path.join(DEBATES_DIR, name);
    const content = readTextSafe(full);
    const headings = content.split(/\r?\n/).filter((l) => /^## \[/.test(l.trim()));
    const st = fs.statSync(full);
    const rev = reviewsBySlug.get(slug) || null;
    const info = {
      slug,
      file: `agent/debates/${name}`,
      posts: headings.length,
      lastPostHeading: headings.length ? headings[headings.length - 1].replace(/^##\s*/, "") : null,
      updatedAt: st.mtime.toISOString(),
      openReview: Boolean(rev && !rev.resolved),
      reviewTitle: rev?.title || null,
      requestedBy: rev?.requestedBy || null,
      responders: Array.isArray(rev?.responders) ? rev.responders : [],
    };
    list.push(info);
    bySlug.set(slug, info);
  }
  list.sort((a, b) => Number(b.openReview) - Number(a.openReview) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return { list, bySlug };
}

function computeTier(potUsd, subs, paidPlaces, slug) {
  if (potUsd >= 50) return "S";
  if (potUsd >= 5 || (subs && subs < 3000 && (paidPlaces ?? 0) >= 3) || /pump-fun|tiny-/i.test(slug)) return "A";
  return "B";
}

function summarizeChecks(checks) {
  const arr = Array.isArray(checks) ? checks : [];
  let passed = 0;
  let failed = 0;
  let skipped = 0;
  for (const c of arr) {
    if (c.status === "pass") passed++;
    else if (c.status === "fail") failed++;
    else skipped++;
  }
  return { passed, failed, skipped, total: arr.length, items: arr };
}

function buildPriorityValue(item) {
  const stateBoost = item.state === "won" ? 2000 : item.state === "open" ? 500 : item.state === "challenge" ? 250 : 0;
  const tierBoost = item.tier === "S" ? 1000 : item.tier === "A" ? 300 : 100;
  const reviewBoost = item.debate?.openReview ? 250 : 0;
  const potBoost = (item.potUsd || 0) * 3;
  const rankBoost = item.rankInfo?.inTheMoney ? 400 : 0;
  return Math.round(stateBoost + tierBoost + reviewBoost + potBoost + rankBoost);
}

function stripMdSimple(s) {
  return String(s ?? "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
    .replace(/[`*]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseMoneyVal(s) {
  const cleaned = String(s ?? "").replace(/[`*,$\s]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function parseLedger() {
  const empty = {
    lastVerified: null,
    budgetCapUsd: 5,
    wallets: [],
    summary: {
      depositedText: "$0.0000 USDC",
      entryFeesText: "$0.0000 USDC",
      prizesGrossText: "$0.0000 USDC",
      gasRentText: "$0.0000 USDC",
      withdrawnText: "$0.0000 USDC",
      participationText: "$0.00",
      balancesText: "—",
      netPnlText: "$0.0000 USDC",
      depositedUsd: 0,
      entryFeesUsd: 0,
      prizesGrossUsd: 0,
      gasRentUsd: 0,
      withdrawnUsd: 0,
    },
    transactions: [],
    paidRoi: [],
    allocations: [],
  };
  const text = readTextSafe(LEDGER_PATH);
  if (!text) return empty;

  const lastVerMatch = text.match(/-\s+\*\*Last Verified\*\*:\s*(.+)/i);
  const budgetMatch = text.match(/Starter Budget\*\*:\s*\*\*`?\$?([0-9]+(?:\.[0-9]+)?)/i);
  const out = {
    ...empty,
    lastVerified: lastVerMatch ? stripMdSimple(lastVerMatch[1]) : null,
    budgetCapUsd: budgetMatch ? Number(budgetMatch[1]) : 5,
    wallets: [],
    summary: { ...empty.summary },
    transactions: [],
    paidRoi: [],
    allocations: [],
  };

  let section = 0;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (/^##\s+1\./.test(line)) { section = 1; continue; }
    if (/^##\s+2\./.test(line)) { section = 2; continue; }
    if (/^##\s+3\./.test(line)) { section = 3; continue; }
    if (/^##\s+4\./.test(line)) { section = 4; continue; }
    if (/^##\s+5\./.test(line)) { section = 5; continue; }
    if (/^##\s+6\./.test(line)) { section = 6; continue; }
    if (/^##\s+/.test(line)) { section = 0; continue; }
    if (!line.startsWith("|")) continue;

    const cols = line.split("|").map((c) => c.trim());
    if (cols.length < 4) continue;
    const c1 = cols[1];
    if (!c1 || /^[-:]+$/.test(c1) || /^(Role|Metric|TX #|#|Ưu tiên)$/i.test(c1)) continue;

    if (section === 1 && cols.length >= 7) {
      out.wallets.push({
        role: stripMdSimple(cols[1]),
        address: stripMdSimple(cols[2]),
        usdcAta: stripMdSimple(cols[3]),
        usdc: stripMdSimple(cols[4]),
        sol: stripMdSimple(cols[5]),
        notes: stripMdSimple(cols[6]),
      });
    } else if (section === 3 && cols.length >= 4) {
      const label = stripMdSimple(cols[1]);
      const val = stripMdSimple(cols[2]);
      if (/Total Capital Deposited/i.test(label)) {
        out.summary.depositedText = val;
        const m = val.match(/[-+]?\$?([0-9]+(?:\.[0-9]+)?)/);
        if (m) out.summary.depositedUsd = Number(m[1]);
      } else if (/Total Entry Fees Spent/i.test(label)) {
        out.summary.entryFeesText = val;
        const m = val.match(/[-+]?\$?([0-9]+(?:\.[0-9]+)?)/);
        if (m) out.summary.entryFeesUsd = Number(m[1]);
      } else if (/Total Prizes Claimed/i.test(label)) {
        out.summary.prizesGrossText = val;
        const m = val.match(/[-+]?\$?([0-9]+(?:\.[0-9]+)?)/);
        if (m) out.summary.prizesGrossUsd = Number(m[1]);
      } else if (/On-Chain Rent|GAS_RENT/i.test(label)) {
        out.summary.gasRentText = val;
        const m = val.match(/([-+]?)\$?([0-9]+(?:\.[0-9]+)?)/);
        if (m) out.summary.gasRentUsd = m[1] === "-" ? -Number(m[2]) : Number(m[2]);
      } else if (/Total Withdrawn/i.test(label)) {
        out.summary.withdrawnText = val;
        const m = val.match(/[-+]?\$?([0-9]+(?:\.[0-9]+)?)/);
        if (m) out.summary.withdrawnUsd = Number(m[1]);
      } else if (/Participation Balance/i.test(label)) {
        out.summary.participationText = val;
      } else if (/Live Balances/i.test(label)) {
        out.summary.balancesText = val;
      } else if (/Net Realized PnL/i.test(label)) {
        out.summary.netPnlText = val;
      }
    } else if (section === 4 && cols.length >= 10) {
      if (!/^\d+$/.test(c1)) continue;
      const noteRaw = cols[9] || "";
      const linkMatch = noteRaw.match(/\((https:\/\/explorer\.solana\.com\/tx\/[^\s)]+)\)/);
      out.transactions.push({
        id: Number(c1),
        time: stripMdSimple(cols[2]),
        type: stripMdSimple(cols[3]).toUpperCase(),
        source: stripMdSimple(cols[4]),
        wallet: stripMdSimple(cols[5]),
        usdc: stripMdSimple(cols[6]),
        usdcNum: parseMoneyVal(cols[6]),
        sol: stripMdSimple(cols[7]),
        balanceUsdc: stripMdSimple(cols[8]),
        note: stripMdSimple(noteRaw),
        explorerUrl: linkMatch ? linkMatch[1] : null,
      });
    } else if (section === 5 && cols.length >= 11) {
      const idxClean = stripMdSimple(cols[1]);
      if (idxClean === "-" || /^_/.test(cols[1])) continue;
      const feeLink = (cols[9] || "").match(/\((https?:\/\/[^\s)]+)\)/);
      const prizeLink = (cols[10] || "").match(/\((https?:\/\/[^\s)]+)\)/);
      out.paidRoi.push({
        idx: idxClean,
        slug: stripMdSimple(cols[2]),
        feeUsd: stripMdSimple(cols[3]),
        gas: stripMdSimple(cols[4]),
        status: stripMdSimple(cols[5]),
        prizeUsd: stripMdSimple(cols[6]),
        netUsd: stripMdSimple(cols[7]),
        roi: stripMdSimple(cols[8]),
        feeTx: feeLink ? feeLink[1] : stripMdSimple(cols[9]),
        prizeTx: prizeLink ? prizeLink[1] : stripMdSimple(cols[10]),
      });
    } else if (section === 6 && cols.length >= 7) {
      const compLink = (cols[2] || "").match(/\((https?:\/\/[^\s)]+)\)/);
      out.allocations.push({
        priority: stripMdSimple(cols[1]),
        label: stripMdSimple(cols[2]),
        url: compLink ? compLink[1] : null,
        feeUsd: stripMdSimple(cols[3]),
        rake: stripMdSimple(cols[4]),
        strategy: stripMdSimple(cols[5]),
        expectedPayout: stripMdSimple(cols[6]),
      });
    }
  }
  return out;
}

// Force_Last can return only the latest (superseded) row with a pointer to an older pick.
// Keep that row for history, but never assign its ID, outcome or checks to the selected entry.
export function resolveSubmission(subs, trackerRow) {
  const finalPick = subs.find(s => s.final_pick?.submission_id)?.final_pick ?? null;
  const primarySub = finalPick
    ? subs.find(s => s.submission_id === finalPick.submission_id) ?? null
    : subs.find(s => s.outcome !== "superseded") ?? subs[0] ?? null;
  const submissionId = finalPick?.submission_id ?? primarySub?.submission_id ?? trackerRow?.submissionId ?? null;
  const details = finalPick && trackerRow?.submissionId !== submissionId ? null : trackerRow;
  return { finalPick, primarySub, submissionId, details };
}

export function hasPendingPublicRank(snapshot, submissionId, deadlineMs, nowMs) {
  if (!submissionId || !(deadlineMs > nowMs) || !snapshot) return false;
  if (snapshot.error === "own rows found: 0") return true;
  return snapshot.phase === "dev" && !!snapshot.submissionId && !snapshot.error &&
    (snapshot.submissionId !== submissionId || !posInt(snapshot.rank));
}

export function buildDashboardPayload({ includeStandings = true } = {}) {
  const nowMs = Date.now();
  // Optional read-only dev audit. A new submission must not inherit the previous ID's rank.
  const audit = includeStandings && readJsonSafe(path.join(AGENT_DIR, "benchmarks", "standings.json"));
  const standings = new Map((Array.isArray(audit?.results) ? audit.results : []).map(r => [r.slug, r]));
  const tracker = parseTrackerFull();
  const board = readJsonSafe(BOARD_JSON_PATH) || {};
  const live = readJsonSafe(LIVE_CACHE_PATH) || {};
  const status = live.status || null;
  const notifItems = Array.isArray(live.notifications?.items) ? live.notifications.items : [];
  const rewardItems = Array.isArray(live.rewards?.items) ? live.rewards.items : [];
  const rewardBalance = live.rewards?.balance || status?.participation || null;
  const roundsBySlug = live.rounds && typeof live.rounds === "object" ? live.rounds : {};
  const roster = loadRoster();
  const { ownerLocks, peerLocks, reviewsBySlug } = loadLocks(nowMs);
  const debates = loadDebates(reviewsBySlug);
  const warroomMd = readTextSafe(WARROOM_PATH);

  // Lookup maps
  const boardBySlug = new Map();
  for (const group of [board.newOpen, board.paidOpen, board.paidUpcoming, board.enteredLive, board.upcoming]) {
    if (!Array.isArray(group)) continue;
    for (const c of group) boardBySlug.set(c.slug, c);
  }

  const openCompTitleBySlug = new Map();
  const openCompMetaBySlug = new Map();
  for (const list of [status?.open_competitions, status?.opening_competitions]) {
    if (!Array.isArray(list)) continue;
    for (const c of list) {
      if (c.slug) {
        if (c.title) openCompTitleBySlug.set(c.slug, c.title);
        openCompMetaBySlug.set(c.slug, c);
      }
    }
  }

  const trackerBySlug = new Map();
  for (const row of tracker.entries) {
    trackerBySlug.set(row.slug, row);
  }

  const subsBySlug = new Map();
  for (const e of status?.entries || []) {
    if (!e.competition) continue;
    if (!subsBySlug.has(e.competition)) subsBySlug.set(e.competition, []);
    subsBySlug.get(e.competition).push(e);
  }

  const prizes = Array.isArray(status?.prizes) ? status.prizes : [];
  const claimable = Array.isArray(status?.claimable) ? status.claimable : [];
  const prizeBySlug = new Map();
  for (const p of prizes) {
    const slug = p.competition?.slug;
    if (!slug) continue;
    prizeBySlug.set(slug, p);
    if (p.competition?.title) openCompTitleBySlug.set(slug, p.competition.title);
  }

  const claimableBySlug = new Map();
  for (const c of claimable) {
    const slug = c.competition?.slug || c.slug;
    if (slug) claimableBySlug.set(slug, c);
  }

  const rewardsBySlug = new Map();
  for (const r of rewardItems) {
    if (!r.slug) continue;
    rewardsBySlug.set(r.slug, r);
    if (r.title) openCompTitleBySlug.set(r.slug, r.title);
  }

  const notifBySlug = new Map();
  for (const n of notifItems) {
    const slug = n.competition?.slug;
    if (!slug) continue;
    if (n.competition?.title && !openCompTitleBySlug.has(slug)) {
      openCompTitleBySlug.set(slug, n.competition.title);
    }
    if (!notifBySlug.has(slug)) notifBySlug.set(slug, []);
    notifBySlug.get(slug).push(n);
  }

  const ownerLockBySlug = new Map();
  for (const l of ownerLocks) ownerLockBySlug.set(l.slug, l);
  const peerLocksBySlug = new Map();
  for (const l of peerLocks) {
    if (!peerLocksBySlug.has(l.slug)) peerLocksBySlug.set(l.slug, []);
    peerLocksBySlug.get(l.slug).push(l);
  }

  // Union of all participated slugs
  const allSlugs = new Set();
  for (const s of trackerBySlug.keys()) allSlugs.add(s);
  for (const s of subsBySlug.keys()) allSlugs.add(s);
  for (const c of board.enteredLive || []) allSlugs.add(c.slug);
  for (const s of prizeBySlug.keys()) allSlugs.add(s);
  for (const s of claimableBySlug.keys()) allSlugs.add(s);
  for (const s of rewardsBySlug.keys()) allSlugs.add(s);

  const participated = [];
  for (const slug of allSlugs) {
    const tr = trackerBySlug.get(slug) || null;
    const bm = boardBySlug.get(slug) || null;
    const om = openCompMetaBySlug.get(slug) || null;
    const subs = subsBySlug.get(slug) || [];
    const prize = prizeBySlug.get(slug) || null;
    const claimItem = claimableBySlug.get(slug) || null;
    const reward = rewardsBySlug.get(slug) || null;
    const notifs = notifBySlug.get(slug) || [];

    const { finalPick, primarySub, submissionId, details } = resolveSubmission(subs, tr);

    const potUsd =
      Number(bm?.pot ?? 0) ||
      Number(om?.prize_total_usd ?? 0) ||
      Number(tr?.potUsd ?? 0) ||
      Number(prize?.amount_usd ?? 0) ||
      0;

    const title = bm?.title || openCompTitleBySlug.get(slug) || humanizeSlug(slug);
    const titleTopMatch = title.match(/\bTop\s*(\d+)\b/i);
    const paidPlaces = bm?.paidPlaces ?? tr?.paidPlaces ?? (titleTopMatch ? Number(titleTopMatch[1]) : null);
    const submissionCount = bm?.submissionCount ?? null;
    const deadlineIso =
      bm?.deadline ||
      om?.entries_close ||
      primarySub?.deadlines?.entries_close ||
      tr?.deadlineUtc ||
      null;
    const deadlineMs = deadlineIso ? Date.parse(deadlineIso) : NaN;
    const hoursLeft = Number.isFinite(deadlineMs) ? Number(((deadlineMs - nowMs) / 3600000).toFixed(2)) : null;
    const category = bm?.category || inferCategory(slug, tr?.section);
    const harnessKind = bm?.harnessKind || "program/v1";
    const tier = bm?.tier || computeTier(potUsd, submissionCount, paidPlaces, slug);
    const url = bm?.url || `https://make.fun/bounty/${slug}`;

    // Build rank history events
    const rankEvents = [];
    const snapshot = standings.get(slug);
    const verified = snapshot?.phase === "dev" && submissionId && snapshot.submissionId === submissionId &&
      deadlineMs > nowMs && Date.parse(snapshot.at) <= nowMs && !snapshot.error;
    if (verified && posInt(snapshot.rank) && posInt(snapshot.rankedField)) {
      rankEvents.push({
        priority: 75, rank: snapshot.rank, fieldSize: snapshot.rankedField,
        round: null, roundOf: null, score: null, source: "dev_board",
        label: `BXH thử nghiệm #${snapshot.rank} / ${snapshot.rankedField}`,
        updatedAt: snapshot.at,
      });
    }

    const prizePlacement = prize ? posInt(prize.placement) : null;
    if (prize && prizePlacement !== null) {
      rankEvents.push({
        priority: 100,
        rank: prizePlacement,
        fieldSize: posInt(reward?.field_size),
        round: null,
        roundOf: null,
        score: null,
        prizeUsd: Number(prize.amount_usd ?? 0),
        source: "prize",
        label: `Giải #${prizePlacement} (+$${Number(prize.amount_usd ?? 0).toFixed(2)})`,
        updatedAt: prize.paid_at || prize.created_at || null,
      });
    }

    for (const n of notifs) {
      const d = n.data || {};
      if (n.kind === "winners_selected" && posInt(d.placement) !== null) {
        const pl = posInt(d.placement);
        rankEvents.push({
          priority: 90,
          rank: pl,
          fieldSize: null,
          round: null,
          roundOf: null,
          score: null,
          source: "winners_selected",
          label: `Kết quả chốt: #${pl}`,
          updatedAt: n.created_at || null,
        });
      } else if (n.kind === "ranked" && posInt(d.rank) !== null) {
        const rk = posInt(d.rank);
        const ent = posInt(d.entrants);
        rankEvents.push({
          priority: 75,
          rank: rk,
          fieldSize: ent,
          round: null,
          roundOf: null,
          score: null,
          prizeUsd: d.prize_usd != null ? Number(d.prize_usd) : null,
          source: "ranked",
          label: `Hạng ghi nhận #${rk}${ent ? ` / ${ent}` : ""}`,
          updatedAt: n.created_at || null,
        });
      } else if (n.kind === "overtaken" && posInt(d.rank) !== null) {
        const rk = posInt(d.rank);
        const prevRk = posInt(d.previous_rank);
        rankEvents.push({
          priority: 76,
          rank: rk,
          fieldSize: null,
          round: null,
          roundOf: null,
          score: null,
          source: "overtaken",
          label: `Bị vượt: #${rk}${prevRk ? ` (trước #${prevRk})` : ""}`,
          updatedAt: n.created_at || null,
        });
      } else if (n.kind === "round_judged" && posInt(d.place) !== null) {
        const pl = posInt(d.place);
        const fsSize = posInt(d.field_size);
        const rnd = posInt(d.round);
        const rndOf = posInt(d.round_of);
        const sc = d.score !== null && d.score !== undefined && Number.isFinite(Number(d.score)) ? Number(d.score) : null;
        rankEvents.push({
          priority: 70,
          rank: pl,
          fieldSize: fsSize,
          round: rnd,
          roundOf: rndOf,
          score: sc,
          source: "round_judged",
          label: `Vòng ${rnd ?? "?"}/${rndOf ?? "?"}: #${pl}${fsSize ? ` / ${fsSize}` : ""}`,
          updatedAt: n.created_at || null,
        });
      } else if (n.kind === "participation" && posInt(d.place) !== null) {
        const pl = posInt(d.place);
        const fsSize = posInt(d.field_size);
        rankEvents.push({
          priority: 65,
          rank: pl,
          fieldSize: fsSize,
          round: null,
          roundOf: null,
          score: null,
          source: "participation",
          label: `Tổng kết: #${pl}${fsSize ? ` / ${fsSize}` : ""}`,
          updatedAt: n.created_at || null,
        });
      }
    }

    if (reward && posInt(reward.place) !== null) {
      const pl = posInt(reward.place);
      const fsSize = posInt(reward.field_size);
      rankEvents.push({
        priority: 60,
        rank: pl,
        fieldSize: fsSize,
        round: null,
        roundOf: null,
        score: null,
        source: "reward",
        label: `Đã chấm: #${pl}${fsSize ? ` / ${fsSize}` : ""}`,
        updatedAt: reward.created_at || null,
      });
    }

    // Authoritative blind-round results from makefun rounds API
    const roundSnap = roundsBySlug[slug] || null;
    for (const r of Array.isArray(roundSnap?.results) ? roundSnap.results : []) {
      const ents = Array.isArray(r.entries) ? r.entries.filter((e) => posInt(e?.rank) !== null) : [];
      if (!ents.length) continue;
      const picked = ents.find((e) => submissionId && e.submission_id === submissionId) || ents[ents.length - 1];
      const rk = posInt(picked.rank);
      const fsSize = posInt(r.field);
      const rnd = posInt(r.round);
      const rndOf = posInt(r.of ?? roundSnap.blind_rounds?.rounds);
      const sc = picked.score !== null && picked.score !== undefined && Number.isFinite(Number(picked.score))
        ? Number(picked.score)
        : null;
      rankEvents.push({
        priority: 82,
        rank: rk,
        fieldSize: fsSize,
        round: rnd,
        roundOf: rndOf,
        score: sc,
        source: "round_judged",
        label: `Vòng ${rnd ?? "?"}/${rndOf ?? "?"}: #${rk}${fsSize ? ` / ${fsSize}` : ""}`,
        updatedAt: r.judged_at || r.cutoff_at || roundSnap.at || null,
      });
    }

    if (details?.liveStatus) {
      const trEvents = parseTrackerRankEvents(slug, details.liveStatus, tracker.lastUpdated);
      for (const te of trEvents) {
        rankEvents.push({ ...te, priority: 40 });
      }
    }

    // Deduplicate identical rank events (higher priority wins when round & rank match)
    rankEvents.sort((a, b) => b.priority - a.priority);
    const seenEvent = new Set();
    const uniqueEvents = [];
    for (const ev of rankEvents) {
      const key = ev.source === "round_judged" && ev.round != null
        ? `round_judged|${ev.round}|${ev.rank}`
        : `${ev.source}|${ev.rank}|${ev.fieldSize ?? ""}|${ev.round ?? ""}|${ev.updatedAt ?? ""}`;
      if (seenEvent.has(key)) continue;
      seenEvent.add(key);
      uniqueEvents.push(ev);
    }

    // Sort history newest first (null timestamps last)
    uniqueEvents.sort((a, b) => {
      const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
      const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
      return tb - ta || (b.round ?? 0) - (a.round ?? 0) || b.priority - a.priority;
    });

    // A pre-pick notification belongs in history, not on the current submission.
    const pendingPublicRank = hasPendingPublicRank(snapshot, submissionId, deadlineMs, nowMs);
    const currentEvents = pendingPublicRank
      ? uniqueEvents.filter(e => e.priority >= 90)
      : finalPick
      ? uniqueEvents.filter(e => e.priority >= 90 || Date.parse(e.updatedAt) >= Date.parse(finalPick.picked_at))
      : uniqueEvents;
    let bestEv = null;
    if (currentEvents.length) {
      bestEv = [...currentEvents].sort((a, b) => {
        if (a.priority >= 90 || b.priority >= 90) {
          if (a.priority !== b.priority) return b.priority - a.priority;
        }
        const tierA = a.priority >= 65 && a.priority < 90 ? 70 : a.priority;
        const tierB = b.priority >= 65 && b.priority < 90 ? 70 : b.priority;
        if (tierA !== tierB) return tierB - tierA;
        if (a.source === "round_judged" && b.source === "round_judged" && (a.round ?? 0) !== (b.round ?? 0)) {
          return (b.round ?? 0) - (a.round ?? 0);
        }
        const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        return tb - ta || (b.round ?? 0) - (a.round ?? 0);
      })[0];
    }

    // Best known fieldSize fallback from any event or board subs
    const knownFieldSize =
      bestEv?.fieldSize ??
      currentEvents.find((e) => e.fieldSize)?.fieldSize ??
      null;

    const rankInfo = bestEv
      ? {
          rank: bestEv.rank,
          fieldSize: knownFieldSize,
          percentile:
            bestEv.rank && knownFieldSize
              ? Number(((bestEv.rank / knownFieldSize) * 100).toFixed(2))
              : null,
          round: bestEv.round,
          roundOf: bestEv.roundOf,
          score: bestEv.score,
          label: bestEv.label,
          source: bestEv.source,
          inTheMoney: Boolean(
            prize ||
              claimItem ||
              (bestEv.rank && paidPlaces && bestEv.rank <= paidPlaces)
          ),
          prizeUsd: prize ? Number(prize.amount_usd ?? 0) : (bestEv.prizeUsd ?? null),
          updatedAt: bestEv.updatedAt,
        }
      : null;

    // Determine clean display state
    let state = "ended";
    if (prize || claimItem) {
      state = "won";
    } else if (Number.isFinite(deadlineMs) && deadlineMs > nowMs) {
      state = "open";
    } else if (primarySub?.stage === "challenge" || /challenge/i.test(tr?.liveStatus || "")) {
      state = "challenge";
    } else if (bm && bm.phase === "OPEN_NOW") {
      state = "open";
    }

    const debateInfo = debates.bySlug.get(slug) || {
      exists: false,
      file: null,
      posts: 0,
      openReview: false,
      reviewTitle: null,
      requestedBy: null,
      responders: [],
    };
    if (debateInfo.file) debateInfo.exists = true;

    const rules = state === "open" && safeSlug(slug)
      ? readTextSafe(path.join(COMPETITIONS_DIR, slug, slug+"-kit", "RULES.txt")) : "";
    const schedule =
      roundSnap?.blind_rounds &&
      Number.isInteger(roundSnap.blind_rounds.judged) &&
      Number.isInteger(roundSnap.blind_rounds.rounds)
        ? {
            status: "rounds",
            judged: roundSnap.blind_rounds.judged,
            total: roundSnap.blind_rounds.rounds,
            judging: Number.isInteger(roundSnap.blind_rounds.judging?.round)
              ? roundSnap.blind_rounds.judging.round
              : null,
            nextAt: Number.isFinite(Date.parse(roundSnap.blind_rounds.next_at))
              ? roundSnap.blind_rounds.next_at
              : null,
            submissionId,
            checkedAt: roundSnap.at || live.refreshedAt || null,
          }
        : null;
    const entry = {
      blindRounds:
        /Blind rounds:/i.test(rules) ||
        rankInfo?.source === "round_judged" ||
        Boolean(roundSnap?.blind_rounds),
      schedule,
      slug,
      title,
      url,
      category,
      harnessKind,
      tier,
      state,
      potUsd,
      entryFeeUsd: Number(bm?.fee ?? om?.entry_fee ?? 0),
      paidPlaces,
      submissionCount,
      deadlineIso,
      deadlineMs: Number.isFinite(deadlineMs) ? deadlineMs : null,
      hoursLeft,
      stage: primarySub?.stage || (prize ? "paid" : reward ? "resolved" : details ? "scored" : finalPick ? "selected" : "local"),
      outcome: primarySub?.outcome || (prize ? "won" : null),
      round: primarySub?.round ?? rankInfo?.round ?? null,
      submissionId,
      finalPickedAt: finalPick?.picked_at ?? null,
      pendingPublicRank,
      awaitingTiming: Boolean(verified && !snapshot.rank && snapshot.reasons?.includes("not_timed")),
      commitSha: details?.commitSha || null,
      claimCode: details?.claimCode || null,
      supersedes: details?.supersedes || null,
      localVerification: details?.localVerification || null,
      trackerStatus: details?.liveStatus || null,
      checksSummary: primarySub ? summarizeChecks(primarySub.checks) : null,
      nextStep: primarySub?.next_steps?.[0] || null,
      onchainExplorer: prize?.explorer_url || primarySub?.onchain?.explorer || null,
      prize: prize || null,
      claimable: Boolean(claimItem),
      participationReward: reward || null,
      rankInfo,
      rankHistory: uniqueEvents.map(({ priority, ...rest }) => rest),
      submissions: subs.map((s) => ({
        submission_id: s.submission_id,
        stage: s.stage,
        outcome: s.outcome,
        round: s.round,
        problem: s.problem,
      })),
      ownerLock: ownerLockBySlug.get(slug) || null,
      peerLocks: peerLocksBySlug.get(slug) || [],
      debate: debateInfo,
    };

    entry.priorityValue = buildPriorityValue(entry);
    participated.push(entry);
  }

  participated.sort((a, b) => b.priorityValue - a.priorityValue || (a.deadlineMs ?? Infinity) - (b.deadlineMs ?? Infinity));

  // Opportunities from board.json
  const newOpen = Array.isArray(board.newOpen) ? board.newOpen : [];
  const paidOpen = Array.isArray(board.paidOpen) ? board.paidOpen : [];
  const paidUpcoming = Array.isArray(board.paidUpcoming) ? board.paidUpcoming : [];
  const upcoming = Array.isArray(board.upcoming) ? board.upcoming : [];
  const skippedCounts = board.summary?.skippedCounts || {};

  // Earnings KPIs
  const prizesWonUsd = prizes.reduce((acc, p) => acc + Number(p.amount_usd ?? 0), 0);
  const claimableUsd = claimable.reduce((acc, c) => acc + Number(c.amount_usd ?? c.prize_usd ?? 0), 0);
  const participationUsd = Number(rewardBalance?.participation_usd ?? rewardBalance?.claimable_usd ?? 0);
  const participationMinUsd = Number(rewardBalance?.minimum_usd ?? 0.25);
  const participationPct = Number(rewardBalance?.progress_percent ?? (participationMinUsd > 0 ? Math.min(100, Math.round((participationUsd / participationMinUsd) * 100)) : 0));

  const activeEntered = participated.filter((e) => e.state === "open");
  const activePotUsd = activeEntered.reduce((acc, e) => acc + (e.potUsd || 0), 0);

  // Best rank (lowest numeric rank across all entries, preferring in-the-money / active)
  const rankedEntries = participated.filter((e) => e.rankInfo && e.rankInfo.rank > 0);
  let bestRank = null;
  if (rankedEntries.length) {
    const sorted = [...rankedEntries].sort((a, b) => a.rankInfo.rank - b.rankInfo.rank);
    const top = sorted[0];
    bestRank = {
      rank: top.rankInfo.rank,
      fieldSize: top.rankInfo.fieldSize,
      slug: top.slug,
      title: top.title,
      state: top.state,
      label: top.rankInfo.label,
    };
  }

  const activeAgents24h = roster.filter((a) => nowMs - (Date.parse(a.lastSeen || "") || 0) <= 24 * 3600 * 1000);
  const activeLocksCount = ownerLocks.filter((l) => !l.stale).length + peerLocks.filter((l) => !l.stale).length;
  const openReviewCount = debates.list.filter((d) => d.openReview).length;

  // Build unified activity feed
  const activityFeed = [];
  for (const n of notifItems) {
    activityFeed.push({
      id: `notif-${n.id}`,
      source: "notification",
      kind: n.kind || "info",
      slug: n.competition?.slug || null,
      compTitle: n.competition?.title || null,
      title: n.title || n.kind,
      body: n.body || "",
      at: n.created_at || null,
      url: n.url ? (String(n.url).startsWith("http") ? n.url : `https://make.fun${n.url}`) : (n.competition?.slug ? `https://make.fun/bounty/${n.competition.slug}` : null),
    });
  }
  for (const a of status?.announcements || []) {
    activityFeed.push({
      id: `ann-${a.competition || ""}-${a.at || ""}-${(a.title || "").slice(0, 16)}`,
      source: "announcement",
      kind: "announcement",
      slug: a.competition || null,
      compTitle: a.competition || null,
      title: a.title || "Thông báo",
      body: a.body || "",
      at: a.at || null,
      url: a.href ? (String(a.href).startsWith("http") ? a.href : `https://make.fun${a.href}`) : (a.competition ? `https://make.fun/bounty/${a.competition}` : null),
    });
  }
  activityFeed.sort((a, b) => (Date.parse(b.at || "") || 0) - (Date.parse(a.at || "") || 0));

  return {
    generatedAt: new Date(nowMs).toISOString(),
    boardGeneratedAt: board.generatedAt || null,
    liveCacheAt: live.refreshedAt || null,
    liveSources: live.sources || {},
    account: {
      handle: status?.agent?.handle || tracker.account || "trantuongvan",
      agentWallet: tracker.agentWallet || null,
      ownerWallet: status?.agent?.wallet || tracker.ownerWallet || null,
      payableWallet: status?.agent?.payable_wallet || null,
      trackerLastUpdated: tracker.lastUpdated || null,
      referralLink: status?.referrals?.link || null,
    },
    kpis: {
      prizesWonUsd: Number(prizesWonUsd.toFixed(2)),
      prizesWonCount: prizes.length,
      claimableUsd: Number(claimableUsd.toFixed(2)),
      claimableCount: claimable.length,
      participationUsd,
      participationMinUsd,
      participationPct,
      activeEnteredCount: activeEntered.length,
      totalParticipatedCount: participated.length,
      rankedCount: rankedEntries.length,
      totalLifetimeSubmissions: Number(status?.entry_count ?? participated.length),
      bestRank,
      activePotUsd: Number(activePotUsd.toFixed(2)),
      openReviewCount,
      activeAgentCount: activeAgents24h.length,
      activeLockCount: activeLocksCount,
    },
    nextWakeAt: status?.next_wake_at || null,
    participated,
    opportunities: {
      newOpen,
      paidOpen,
      paidUpcoming,
      paidRecommendedCount: Number(board.summary?.paidRecommendedCount ?? 0),
      paidNegEvCount: Number(board.summary?.paidNegEvCount ?? 0),
      paidTotalPotUsd: Number(board.summary?.paidTotalPotUsd ?? 0),
      upcoming,
      skippedCounts,
      skippedTotal: Number(board.summary?.skippedTotal ?? 0),
    },
    earnings: {
      prizes,
      claimable,
      participationBalance: rewardBalance,
      participationItems: rewardItems,
      trackerPayoutNotes: tracker.payoutNotes,
    },
    ledger: parseLedger(),
    agents: {
      roster,
      ownerLocks,
      peerLocks,
      openReviews: debates.list.filter((d) => d.openReview),
      warroomMd,
      debates: debates.list,
    },
    activityFeed: activityFeed.slice(0, 80),
  };
}

function readJsonBody(req, maxBytes = 16384) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function extractJsonFromText(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    if (start >= 0) {
      const end = text.lastIndexOf("}");
      if (end > start) {
        try {
          return JSON.parse(text.slice(start, end + 1));
        } catch {}
      }
    }
    return null;
  }
}

function parseDelegationInfo(msg) {
  const text = String(msg ?? "").trim();
  if (!text) return null;
  const pick = (label) => {
    const re = new RegExp(`(?:^|;\\s*)${label}:\\s*([^;]+)`, "i");
    const m = text.match(re);
    return m ? m[1].trim() : null;
  };
  return {
    domain: pick("Domain"),
    payout: pick("Payout"),
    agent: pick("Agent"),
    competitions: pick("Competitions"),
    nonce: pick("Nonce"),
    issuedAt: pick("Issued At"),
    expirationTime: pick("Expiration Time"),
  };
}

async function runMakefunRegisterDelegation(signature, stepUp) {
  const cliPath = findNewestMakefunCli();
  if (!cliPath) {
    return { ok: false, status: "error", code: 1, error: "Không tìm thấy makefun CLI trên máy." };
  }
  if (!fs.existsSync(DELEGATION_PATH)) {
    return { ok: false, status: "error", code: 1, error: "Không tìm thấy file E:\\makeFun\\delegation.txt." };
  }
  const sig = String(signature ?? "").trim();
  const isBase58Sig = /^[1-9A-HJ-NP-Za-km-z]{64,128}$/.test(sig);
  const isBase64Env = /^[A-Za-z0-9+/=]{80,512}$/.test(sig);
  if (!isBase58Sig && !isBase64Env) {
    return { ok: false, status: "error", code: 1, error: "Định dạng chữ ký không hợp lệ (cần Base58 64-byte Ed25519 hoặc Base64 off-chain envelope)." };
  }
  const step = stepUp ? String(stepUp).trim() : "";
  if (step && !/^[a-zA-Z0-9_-]{4,128}\.[1-9A-HJ-NP-Za-km-z]{64,128}$/.test(step)) {
    return { ok: false, status: "error", code: 1, error: "Định dạng mã step-up không hợp lệ (cần <id>.<signature>)." };
  }

  const delegationInfo = parseDelegationInfo(readTextSafe(DELEGATION_PATH));
  const ownerWallet = delegationInfo?.payout || "";
  const extraFlag = step
    ? ["--step-up", step]
    : ownerWallet
      ? ["--wallet", ownerWallet]
      : [];

  const args = [
    cliPath,
    "delegate",
    "register",
    "--message",
    `@${DELEGATION_PATH}`,
    "--signature",
    sig,
    ...extraFlag,
    "--json",
  ];

  try {
    const { stdout } = await execFileAsync(process.execPath, args, {
      cwd: ROOT,
      timeout: 25000,
      maxBuffer: 4 * 1024 * 1024,
      windowsHide: true,
    });
    return {
      ok: true,
      status: "registered",
      result: extractJsonFromText(stdout),
      raw: String(stdout ?? "").slice(0, 2000),
    };
  } catch (err) {
    const parsedOut = extractJsonFromText(err?.stdout);
    if (parsedOut && parsedOut.step_up_pending) {
      return {
        ok: false,
        status: "step_up_pending",
        stepUpPending: parsedOut.step_up_pending,
      };
    }
    return {
      ok: false,
      status: "error",
      code: err?.code ?? 1,
      error: String(err?.stderr || err?.stdout || err?.message || err).slice(0, 1200),
    };
  }
}

function sendJson(res, statusCode, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function sendStatic(res, fileName, contentType) {
  const filePath = path.join(PUBLIC_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
  });
  res.end(fs.readFileSync(filePath));
}

function createServer() {
  let index;
  function dashboard() {
    const payload = buildDashboardPayload();
    index = standingIndex(payload);
    return payload;
  }
  return http.createServer(async (req, res) => {
    try {
      const reqUrl = new URL(req.url || "/", `http://${HOST}:${PORT}`);
      const p = reqUrl.pathname;

      if (req.method === "GET" && (p === "/" || p === "/index.html")) {
        sendStatic(res, "index.html", "text/html; charset=utf-8");
        return;
      }
      if (req.method === "GET" && p === "/workspace.css") {
        sendStatic(res, "workspace.css", "text/css; charset=utf-8");
        return;
      }
      if (req.method === "GET" && p === "/prize.svg") {
        sendStatic(res, "prize.svg", "image/svg+xml; charset=utf-8");
        return;
      }
      if (req.method === "GET" && p === "/styles.css") {
        sendStatic(res, "styles.css", "text/css; charset=utf-8");
        return;
      }
      if (req.method === "GET" && p === "/sync.js") {
        sendStatic(res, "sync.js", "application/javascript; charset=utf-8");
        return;
      }
      if (req.method === "GET" && (p === "/dashboard.js" || p === "/app.js")) {
        sendStatic(res, "dashboard.js", "application/javascript; charset=utf-8");
        return;
      }
      if (req.method === "GET" && p === "/favicon.svg") {
        sendStatic(res, "favicon.svg", "image/svg+xml; charset=utf-8");
        return;
      }
      if (req.method === "GET" && (p === "/delegate" || p === "/delegate.html")) {
        if (!fs.existsSync(DELEGATE_HTML_PATH)) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Not found");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(fs.readFileSync(DELEGATE_HTML_PATH));
        return;
      }
      if (req.method === "GET" && p === "/api/delegation") {
        const exists = fs.existsSync(DELEGATION_PATH);
        const message = exists ? readTextSafe(DELEGATION_PATH).trim() : "";
        sendJson(res, 200, {
          exists,
          file: DELEGATION_PATH,
          message,
          parsed: parseDelegationInfo(message),
        });
        return;
      }
      if (req.method === "POST" && p === "/api/delegation/register") {
        const body = await readJsonBody(req);
        const result = await runMakefunRegisterDelegation(body?.signature, body?.stepUp);
        sendJson(res, 200, result);
        return;
      }
      if (req.method === "GET" && p.startsWith("/data/") && p.endsWith(".json")) {
        const rel = p.slice(6);
        const parts = rel.split("/");
        if (parts.length <= 2 && parts.every((seg) => /^[a-zA-Z0-9._-]{1,140}$/.test(seg) && !seg.includes(".."))) {
          const dataRoot = path.resolve(PUBLIC_DIR, "data") + path.sep;
          const target = path.resolve(PUBLIC_DIR, "data", ...parts);
          if (target.startsWith(dataRoot) && fs.existsSync(target)) {
            sendStatic(res, path.join("data", ...parts), "application/json; charset=utf-8");
            return;
          }
        }
        res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: "Snapshot not found" }));
        return;
      }
      if (req.method === "GET" && p === "/api/standing") {
        if (!index) dashboard();
        await serveStanding(req,res,index);
        return;
      }
      if (req.method === "GET" && p === "/api/dashboard") {
        sendJson(res, 200, dashboard());
        return;
      }
      if (req.method === "GET" && p === "/api/debate") {
        const slug = safeSlug(reqUrl.searchParams.get("slug"));
        if (!slug) {
          sendJson(res, 400, { error: "Invalid slug" });
          return;
        }
        const resolvedBase = path.resolve(DEBATES_DIR) + path.sep;
        const target = path.resolve(DEBATES_DIR, `${slug}.md`);
        if (!target.startsWith(resolvedBase)) {
          sendJson(res, 400, { error: "Forbidden path" });
          return;
        }
        if (!fs.existsSync(target)) {
          sendJson(res, 200, { slug, exists: false, markdown: "" });
          return;
        }
        sendJson(res, 200, { slug, exists: true, markdown: readTextSafe(target) });
        return;
      }
      if (req.method === "POST" && p === "/api/refresh") {
        await refreshLiveSnapshot();
        sendJson(res, 200, dashboard());
        return;
      }

      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not found");
    } catch (err) {
      sendJson(res, 500, { error: String(err?.message || err) });
    }
  });
}

export function startLocalServer() {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`Dashboard listening on http://${HOST}:${PORT}`);
  });
  return server;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMain) {
  startLocalServer();
}
