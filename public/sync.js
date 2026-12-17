// Only carry a public check forward while the account and selected entry still match.
export function mergeSnapshot(previous, next) {
  if (!previous || previous.account.handle !== next.account.handle) return next;
  if (Date.parse(previous.exportedAt) > Date.parse(next.exportedAt)) return previous;
  const old = new Map(previous.participated.map(x => [x.slug,x]));
  for (const entry of next.participated) {
    const last = old.get(entry.slug);
    if (entry.state !== "open" || !entry.submissionId || last?.submissionId !== entry.submissionId ||
        !!entry.blindRounds !== !!last.blindRounds) continue;
    if (last.schedule) entry.schedule = last.schedule;
    if (last.publicCheck) applyStanding(entry,last.publicCheck);
  }
  return next;
}

export function applyStanding(entry, result) {
  if (entry.state !== "open" || result.submissionId !== entry.submissionId) return false;
  const time = Date.parse(result.checkedAt);
  if (!Number.isFinite(time) || time < Date.parse(entry.publicCheck?.checkedAt)) return false;
  if (result.status === "rounds") {
    entry.schedule = result;
    return true;
  }
  if (entry.blindRounds || !entry.submissionId || time < Date.parse(entry.finalPickedAt) ||
      time < Date.parse(entry.rankInfo?.updatedAt)) return false;
  switch (result.status) {
    case "ranked":
      if (!Number.isInteger(result.rank) || result.rank < 1) return false;
      entry.rankInfo = result;
      entry.awaitingTiming = false;
      entry.pendingPublicRank = false;
      break;
    case "pending":
    case "mismatch":
      entry.rankInfo = null;
      entry.awaitingTiming = !!result.awaitingTiming;
      entry.pendingPublicRank = true;
      break;
    case "hidden":
      // A closed score board cannot verify a previous public rank.
      if (entry.rankInfo?.source === "dev_board") entry.rankInfo = null;
      break;
    default:
      return false;
  }
  entry.publicCheck = result;
  return true;
}

export async function checkStandings(entries, getStanding, onProgress) {
  // Pull a few boards at a time. Failure on one slug must not cancel the others.
  const queue = entries.values();
  let completed = 0;
  async function worker() {
    for (const entry of queue) {
      try {
        const result = await getStanding(entry);
        entry.checkFailed = !applyStanding(entry,result);
      } catch {
        entry.checkFailed = true;
      }
      completed++;
      if (completed % 4 === 0 || completed === entries.length) onProgress?.(completed);
    }
  }
  await Promise.all(Array.from({length:Math.min(4,entries.length)},worker));
}

export function updateCompetition(item, live) {
  item.potUsd = live.pot ?? item.potUsd;
  item.paidPlaces = live.paidPlaces ?? item.paidPlaces;
  item.submissionCount = live.submissionCount ?? item.submissionCount;
  if (Number.isFinite(Date.parse(live.deadline))) {
    item.deadlineIso = live.deadline;
    item.deadlineMs = Date.parse(live.deadline);
    item.hoursLeft = live.hoursLeft;
  }
  item.tier = live.tier || item.tier;
  if (item.state === "won") return;
  if (live.phase === "OPEN_NOW") item.state = "open";
  if (live.phase === "EXPIRED" && item.state === "open") item.state = "ended";
}
