// Only return our verified public standing or the public schedule of a blind contest.
import { readFileSync } from "node:fs";

let snapshot;
export function standingIndex({participated,account}) {
  const entries = new Map(participated
    .filter(x => x.state === "open" && (x.blindRounds || x.submissionId))
    .map(x => [x.slug,x]));
  return {entries,handle:account.handle};
}

export function readSchedule(board) {
  const rounds = board?.blind_rounds;
  if (!Number.isInteger(rounds?.judged) || !Number.isInteger(rounds.rounds)) return {status:"hidden"};
  return {
    status:"rounds", judged:rounds.judged, total:rounds.rounds,
    judging:Number.isInteger(rounds.judging?.round) ? rounds.judging.round : null,
    nextAt:Number.isFinite(Date.parse(rounds.next_at)) ? rounds.next_at : null
  };
}

export function readStanding(board,entry,handle) {
  if (!board.phase?.scores_visible || !Array.isArray(board.entries)) return {status:"hidden"};
  if (!handle || !entry.submissionId) return {status:"mismatch"};
  const rows = board.entries.filter(x => x.handle === handle);
  if (rows.length !== 1 || rows[0].submission_id !== entry.submissionId) return {status:"mismatch"};
  const row = rows[0];
  if (!row.ranked || !Number.isInteger(row.rank) || row.rank <= 0) {
    return {status:"pending",awaitingTiming:!!row.reasons?.includes("not_timed")};
  }
  return {
    status:"ranked", rank:row.rank, submissionId:entry.submissionId,
    fieldSize:board.entries.filter(x => x.ranked && x.rank > 0).length,
    updatedAt:new Date().toISOString(), source:"dev_board"
  };
}

export default async function handler(req,res) {
  snapshot ??= standingIndex(JSON.parse(readFileSync(new URL("../public/data/dashboard.json",import.meta.url),"utf8")));
  return serveStanding(req,res,snapshot);
}

// Share concurrent checks and retain only the filtered result, never the full board.
const checks = new Map();
async function lookup(entry,handle) {
  const endpoint = entry.blindRounds ? "/rounds" : "/leaderboard";
  const response = await fetch("https://make.fun/api/competitions/"+entry.slug+endpoint, {
    signal:AbortSignal.timeout(15000)
  });
  if (!response.ok) throw Error("Leaderboard unavailable");
  const board = await response.json();
  const result = entry.blindRounds ? readSchedule(board) : readStanding(board,entry,handle);
  return {...result,submissionId:entry.submissionId,checkedAt:new Date().toISOString()};
}

export async function serveStanding(req,res,{entries,handle}) {
  res.setHeader("Content-Type","application/json; charset=utf-8");
  const slug = new URL(req.url,"https://dashboard.invalid").searchParams.get("slug");
  const entry = entries.get(slug);
  if (req.method !== "GET" || !entry || !/^[a-z0-9-]+$/.test(slug) || (entry.deadlineMs && entry.deadlineMs <= Date.now())) {
    res.statusCode = 404;
    return res.end('{"status":"unavailable"}');
  }
  try {
    const key = JSON.stringify([handle,slug,entry.submissionId,entry.blindRounds]);
    for (const [id,check] of checks) if (check.until <= Date.now()) checks.delete(id);
    if (!checks.has(key)) {
      const promise = lookup(entry,handle).catch(error => {
        checks.delete(key);
        throw error;
      });
      checks.set(key,{promise,until:Date.now()+45000});
    }
    const result = await checks.get(key).promise;
    res.setHeader("Cache-Control","no-store");
    res.end(JSON.stringify(result));
  } catch {
    res.statusCode = 503;
    res.end('{"status":"unavailable"}');
  }
}
