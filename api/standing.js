// Only allow entries in the published snapshot with a known public leaderboard.
// Return our own rank and the ranked field count, never the full response.
import { readFileSync } from "node:fs";

const {participated,account} = JSON.parse(readFileSync(new URL("../public/data/dashboard.json",import.meta.url),"utf8"));
const published = new Map(participated.filter(x =>
  x.state==="open" && x.submissionId && (x.rankInfo?.source==="dev_board" || x.awaitingTiming)
).map(x => [x.slug,x]));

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
    const response = await fetch("https://make.fun/api/competitions/"+slug+"/leaderboard", {
      signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error("Leaderboard unavailable");
    const result = readStanding(await response.json(),entry,account.handle);
    res.setHeader("Cache-Control","public, max-age=30, s-maxage=120");
    res.end(JSON.stringify(result));
  } catch {
    res.statusCode = 503;
    res.end('{"status":"unavailable"}');
  }
}
