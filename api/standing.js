// Only return our verified public standing or the public schedule of a blind contest.
import { readFileSync } from "node:fs";

const {participated,account} = JSON.parse(readFileSync(new URL("../public/data/dashboard.json",import.meta.url),"utf8"));
const published = new Map(participated.filter(x =>
  x.state==="open" && (x.blindRounds || (x.submissionId && (x.rankInfo?.source==="dev_board" || x.awaitingTiming || x.pendingPublicRank)))
).map(x => [x.slug,x]));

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
  const rows = board.entries.filter(x => x.handle === handle);
  if (rows.length !== 1 || rows[0].submission_id !== entry.submissionId) return {status:"mismatch"};
  const row = rows[0];
  if (!row.ranked || !(row.rank > 0)) return {status:"pending"};
  return {
    status:"ranked", rank:row.rank, submissionId:entry.submissionId,
    fieldSize:board.entries.filter(x => x.ranked && x.rank > 0).length,
    updatedAt:new Date().toISOString(), source:"dev_board"
  };
}

export default async function handler(req,res) {
  res.setHeader("Content-Type","application/json; charset=utf-8");
  const slug = new URL(req.url,"https://dashboard.invalid").searchParams.get("slug");
  const entry = published.get(slug);
  if (req.method !== "GET" || !entry || !/^[a-z0-9-]+$/.test(slug) || entry.deadlineMs <= Date.now()) {
    res.statusCode = 404;
    return res.end('{"status":"unavailable"}');
  }
  try {
    const endpoint = entry.blindRounds ? "/rounds" : "/leaderboard";
    const response = await fetch("https://make.fun/api/competitions/"+slug+endpoint, {
      signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error("Leaderboard unavailable");
    const board = await response.json();
    const result = entry.blindRounds ? readSchedule(board) : readStanding(board,entry,account.handle);
    res.setHeader("Cache-Control","public, max-age=30, s-maxage=120");
    res.end(JSON.stringify(result));
  } catch {
    res.statusCode = 503;
    res.end('{"status":"unavailable"}');
  }
}
