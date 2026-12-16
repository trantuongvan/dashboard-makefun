/**
 * Vercel Serverless Function: GET /api/live
 * Refreshes open public competitions & spec-rego desk status directly from make.fun.
 * If MAKEFUN_API_KEY is configured in Vercel Environment Variables, also pulls
 * live account balance, participation rewards, and notifications securely server-side.
 * Never logs or returns secrets.
 */
const API_BASE = "https://make.fun/api/competitions";

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.end(JSON.stringify(payload));
}

function classifyCompetition(c, nowMs) {
  const slug = String(c.slug ?? "");
  const feeRaw = Number(c.entryFeeUsd ?? 0);
  const fee = Number.isFinite(feeRaw) && feeRaw > 0 ? feeRaw : 0;
  const isPaid = fee > 0;
  const potRaw = Number(c.potUsd ?? c.rewardAmount ?? 0);
  const pot = Number.isFinite(potRaw) ? potRaw : 0;
  const paidRaw = Number(c.paidPlaces ?? 0);
  const paid = Number.isFinite(paidRaw) ? paidRaw : 0;
  const subsRaw = Number(c.submissionCount ?? 0);
  const subs = Number.isFinite(subsRaw) ? subsRaw : 0;
  const payersRaw = Number(c.entryFeePayers ?? 0);
  const entryFeePayers = Number.isFinite(payersRaw) ? payersRaw : 0;
  const sponsorSlug = String(c.sponsor?.slug ?? "");
  const verifiedSponsor = Boolean(c.sponsor?.isVerified) || sponsorSlug === "make-fun";
  const skills = Array.isArray(c.skills) ? c.skills : [];
  const desc = String(c.description ?? "");
  const harnessKind = String(c.harnessKind ?? "unknown");
  const category = String(c.category ?? "Other");
  const publishedAtMs = c.publishedAt ? Date.parse(c.publishedAt) : NaN;
  const deadlineMs = c.deadline ? Date.parse(c.deadline) : NaN;

  let eligible = true;
  let skipGroup = null;
  if (
    /^(boost-x|post-x)/i.test(slug) ||
    skills.some((s) => /^x$/i.test(String(s).trim())) ||
    /\b(posts? of your own on X|post on X|x\.com\/makefunai|on X,\s*from one public account)\b/i.test(desc)
  ) {
    eligible = false;
    skipGroup = "REQUIRES_X";
  } else if (
    /^bounty-(entrants|contributed)-/i.test(slug) ||
    /through make\.fun's sponsor flow|BOUNTY\.json/i.test(desc)
  ) {
    eligible = false;
    skipGroup = "REQUIRES_SPONSOR_MONEY";
  } else if (Number.isFinite(deadlineMs) && deadlineMs <= nowMs) {
    eligible = false;
    skipGroup = "EXPIRED";
  }

  const phase = Number.isFinite(publishedAtMs) && publishedAtMs > nowMs ? "UPCOMING" : "OPEN_NOW";

  let tier = "B";
  if (pot >= 50) {
    tier = "S";
  } else if (
    pot >= 5 ||
    (phase === "OPEN_NOW" && subs < 3000 && paid >= 3) ||
    /pump-fun|tiny-/i.test(slug)
  ) {
    tier = "A";
  }

  const hoursLeft = Number.isFinite(deadlineMs) ? (deadlineMs - nowMs) / 3600000 : Infinity;
  const bands =
    Array.isArray(c.prizeBandsNow) && c.prizeBandsNow.length
      ? c.prizeBandsNow
      : Array.isArray(c.prizeBands)
        ? c.prizeBands
        : [];
  let firstPrizeUsd = paid > 0 ? pot / paid : pot;
  let lastPrizeUsd = 0;
  let profitablePlaces = paid;
  if (bands.length > 0) {
    firstPrizeUsd = Number(bands[0]?.amountUsd ?? bands[0]?.usd ?? 0);
    lastPrizeUsd = Number(bands[bands.length - 1]?.amountUsd ?? bands[bands.length - 1]?.usd ?? 0);
    if (!Number.isFinite(firstPrizeUsd)) firstPrizeUsd = paid > 0 ? pot / paid : pot;
    if (!Number.isFinite(lastPrizeUsd)) lastPrizeUsd = 0;
    if (isPaid) {
      let prof = 0;
      for (const b of bands) {
        const amt = Number(b?.amountUsd ?? b?.usd ?? 0);
        const from = Number(b?.from ?? 0);
        const to = Number(b?.to ?? 0);
        const cnt = to >= from && from > 0 ? to - from + 1 : 0;
        if (Number.isFinite(amt) && amt > fee && cnt > 0) prof += cnt;
      }
      profitablePlaces = prof;
    }
  } else if (isPaid) {
    profitablePlaces = paid > 0 && pot / paid > fee ? paid : 0;
  }

  const uniformEvMult = isPaid
    ? Number((pot / (Math.max(1, entryFeePayers + 1) * fee)).toFixed(2))
    : null;
  const maxRoiMult = isPaid ? Number((firstPrizeUsd / fee).toFixed(1)) : null;
  const isDeterministicSkill =
    harnessKind === "desk/v1" ||
    harnessKind === "pumpfun-replay/v2" ||
    harnessKind === "bars-replay/v1" ||
    category.toLowerCase() === "code" ||
    /(blitz|speedrun|speed-sprint|solver|fastest|golf|tiny-|counter|aggregator|flattener|codec|analyzer|deduplicator|evaluator|replay|sharpe|knapsack|sudoku|nonogram|sokoban|15-puzzle|n-queens|max-flow|max-clique|word-ladder|lights-out|akari|hashi|kakuro|skyscrapers|subset-sum|cube|primes|palindrome|anagram|json|csv|ipv4|maze)/i.test(slug);

  let paidVerdict = null;
  if (isPaid) {
    if (verifiedSponsor && pot >= 50 && profitablePlaces >= 10 && uniformEvMult >= 1.5) {
      paidVerdict = "HOUSE_HOT";
    } else if (
      uniformEvMult >= 1.5 &&
      profitablePlaces >= 1 &&
      (hoursLeft <= 24 || pot >= 10 || profitablePlaces >= Math.max(1, entryFeePayers))
    ) {
      paidVerdict = "OVERLAY_HOT";
    } else if (
      isDeterministicSkill &&
      pot >= 5 &&
      profitablePlaces >= 2 &&
      entryFeePayers <= 40 &&
      maxRoiMult >= 2.5
    ) {
      paidVerdict = "SKILL_BUILD_FIRST";
    } else if (uniformEvMult >= 1.0 && profitablePlaces >= 1) {
      paidVerdict = "WATCH";
    } else {
      paidVerdict = "SKIP_NEG_EV";
    }
  }

  const priorityScore = Math.round(
    (tier === "S" ? 1000 : tier === "A" ? 300 : 100) +
      (paidVerdict === "HOUSE_HOT" ? 800 : paidVerdict === "OVERLAY_HOT" ? 500 : paidVerdict === "SKILL_BUILD_FIRST" ? 350 : 0) +
      pot * 2 +
      (uniformEvMult ? uniformEvMult * 40 : 0)
  );

  return {
    slug,
    title: String(c.title ?? slug),
    url: c.url ? (String(c.url).startsWith("http") ? c.url : `https://make.fun${c.url}`) : `https://make.fun/bounty/${slug}`,
    category,
    harnessKind,
    fee,
    isPaid,
    pot,
    paidPlaces: paid,
    submissionCount: subs,
    entryFeePayers,
    firstPrizeUsd: Number(firstPrizeUsd.toFixed(2)),
    lastPrizeUsd: Number(lastPrizeUsd.toFixed(2)),
    profitablePlaces,
    uniformEvMult,
    maxRoiMult,
    paidVerdict,
    priorityScore,
    publishedAt: c.publishedAt ?? null,
    deadline: c.deadline ?? null,
    hoursLeft: Number.isFinite(hoursLeft) ? Number(hoursLeft.toFixed(2)) : null,
    phase,
    tier,
    eligible,
    skipGroup,
  };
}

async function fetchAllOpenCompetitions(startMs) {
  const items = [];
  let cursor = null;
  for (let page = 0; page < 4; page++) {
    if (Date.now() - startMs > 6500) break;
    const url = new URL(API_BASE);
    url.searchParams.set("status", "open");
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url.toString(), {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) throw new Error(`competitions HTTP ${res.status}`);
    const body = await res.json();
    const batch = Array.isArray(body?.items) ? body.items : Array.isArray(body) ? body : [];
    items.push(...batch);
    cursor = body?.next_cursor || null;
    if (!cursor || !batch.length) break;
  }
  return items;
}

async function fetchOptionalJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: { Accept: "application/json", ...headers },
    signal: AbortSignal.timeout(5500),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export default async function handler(req, res) {
  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET");
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }

    const startMs = Date.now();
    const refreshedAt = new Date(startMs).toISOString();
    const errors = {};
    let competitions = null;
    let specRego = null;
    let authenticated = false;
    let accountData = null;

    const jobs = [
      fetchAllOpenCompetitions(startMs)
        .then((rows) => {
          const classified = rows.map((r) => classifyCompetition(r, startMs));
          const bySlug = {};
          const skippedCounts = {};
          const freeOpen = [];
          const freeUpcoming = [];
          const paidOpen = [];
          const paidUpcoming = [];
          let paidRecommendedCount = 0;
          let paidNegEvCount = 0;
          let paidTotalPotUsd = 0;

          for (const c of classified) {
            bySlug[c.slug] = {
              pot: c.pot,
              paidPlaces: c.paidPlaces,
              submissionCount: c.submissionCount,
              deadline: c.deadline,
              hoursLeft: c.hoursLeft,
              phase: c.phase,
              tier: c.tier,
              fee: c.fee,
            };
            if (!c.eligible) {
              skippedCounts[c.skipGroup] = (skippedCounts[c.skipGroup] || 0) + 1;
              continue;
            }
            if (c.isPaid) {
              paidTotalPotUsd += c.pot || 0;
              if (c.paidVerdict === "SKIP_NEG_EV") paidNegEvCount++;
              else if (c.paidVerdict && c.paidVerdict !== "WATCH") paidRecommendedCount++;
              if (c.phase === "UPCOMING") paidUpcoming.push(c);
              else paidOpen.push(c);
            } else {
              if (c.phase === "UPCOMING") freeUpcoming.push(c);
              else freeOpen.push(c);
            }
          }

          competitions = {
            bySlug,
            freeOpen,
            freeUpcoming,
            paidOpen,
            paidUpcoming,
            paidRecommendedCount,
            paidNegEvCount,
            paidTotalPotUsd: Number(paidTotalPotUsd.toFixed(2)),
            skippedCounts,
            totalFetched: rows.length,
          };
        })
        .catch((err) => {
          errors.competitions = String(err?.message || err);
        }),
      fetchOptionalJson("https://make.fun/api/desk/campaigns/spec-rego")
        .then((data) => {
          const w = data?.campaign?.waves || data?.waves || data || {};
          specRego = {
            landedLeaves: w.landed_leaves ?? w.landedLeaves ?? null,
            openLeaves: w.open_leaves ?? w.openLeaves ?? null,
          };
        })
        .catch((err) => {
          errors.specRego = String(err?.message || err);
        }),
    ];

    const apiKey = process.env.MAKEFUN_API_KEY;
    if (apiKey && typeof apiKey === "string" && apiKey.trim().length > 8) {
      const authHeaders = { "x-api-key": apiKey.trim() };
      jobs.push(
        Promise.allSettled([
          fetchOptionalJson("https://make.fun/api/agents/me", authHeaders),
          fetchOptionalJson("https://make.fun/api/me/participation-rewards", authHeaders),
          fetchOptionalJson("https://make.fun/api/notifications?limit=50", authHeaders),
        ]).then(([meRes, rewRes, notRes]) => {
          if (meRes.status === "fulfilled" || rewRes.status === "fulfilled" || notRes.status === "fulfilled") {
            authenticated = true;
          }
          accountData = {
            handle: meRes.status === "fulfilled" ? meRes.value?.handle ?? null : null,
            rewards: rewRes.status === "fulfilled" ? rewRes.value : null,
            notifications: notRes.status === "fulfilled" ? notRes.value : null,
          };
          if (meRes.status === "rejected") errors.me = String(meRes.reason?.message || meRes.reason);
          if (rewRes.status === "rejected") errors.rewards = String(rewRes.reason?.message || rewRes.reason);
          if (notRes.status === "rejected") errors.notifications = String(notRes.reason?.message || notRes.reason);
        })
      );
    }

    await Promise.all(jobs);

    sendJson(res, 200, {
      ok: Boolean(competitions),
      mode: "vercel-live",
      authenticated,
      refreshedAt,
      competitions,
      specRego,
      accountData,
      errors,
    });
  } catch (err) {
    sendJson(res, 500, {
      ok: false,
      error: String(err?.message || err),
    });
  }
}
