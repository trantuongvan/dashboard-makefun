import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveSubmission, hasPendingPublicRank, parseTrackerRankEvents } from "./local-server.mjs";

test("do not give a new submission a previous dev rank, including without a final pick",()=>{
  const old={phase:"dev",submissionId:"v1",rank:95};
  assert.equal(hasPendingPublicRank(old,"v2",100,50),true);
  assert.equal(hasPendingPublicRank(old,"v1",100,50),false);
  assert.equal(hasPendingPublicRank({...old,rank:null},"v1",100,50),true);
  assert.equal(hasPendingPublicRank({error:"own rows found: 0"},"v2",100,50),true);
  assert.equal(hasPendingPublicRank(old,"v2",100,101),false);
  assert.equal(hasPendingPublicRank(undefined,"v2",100,50),false);
});

const pick = { submission_id: "first", picked_at: "2026-12-16T15:32:04Z" };
const last = { submission_id: "last", outcome: "superseded", final_pick: pick };
const first = { submission_id: "first", outcome: null, stage: "scored" };
const tracker = { submissionId: "first", commitSha: "a1b2c3d4" };

test("a final pick overrides the latest row even if the selected row is missing", () => {
  const result = resolveSubmission([last], tracker);
  assert.equal(result.submissionId, "first");
  assert.equal(result.primarySub, null);
  assert.equal(result.details.commitSha, tracker.commitSha);
  assert.equal(result.finalPick.picked_at, pick.picked_at);
});

test("a selected row never inherits the other submission's tracker metadata", () => {
  const result = resolveSubmission([last, first], { submissionId: "last" });
  assert.equal(result.primarySub, first);
  assert.equal(result.details, null);
});

test("after clearing the selection, use the active submission", () => {
  const active = { submission_id: "last", final_pick: null, outcome: null };
  const result = resolveSubmission([{ ...first, outcome: "superseded" }, active], null);
  assert.equal(result.primarySub, active);
  assert.equal(result.finalPick, null);
});

test("without any API rows the tracker remains usable", () => {
  assert.equal(resolveSubmission([], tracker).submissionId, tracker.submissionId);
  assert.equal(resolveSubmission([], null).submissionId, null);
});

test("parseTrackerRankEvents handles backticks, hash signs, and commas", () => {
  const s1 = parseTrackerRankEvents("stealth", "**R3 `#41 / 223` (`630,816`, +50 ranks)**", "2026-12-18T18:14:13Z");
  assert.equal(s1.length, 1);
  assert.equal(s1[0].round, 3);
  assert.equal(s1[0].rank, 41);
  assert.equal(s1[0].fieldSize, 223);
  assert.equal(s1[0].score, 630816);

  const s2 = parseTrackerRankEvents("card", "**R2 #1,141 / 10,894 (`592,778`)**", "2026-12-18T12:34:52Z");
  assert.equal(s2.length, 1);
  assert.equal(s2[0].round, 2);
  assert.equal(s2[0].rank, 1141);
  assert.equal(s2[0].fieldSize, 10894);
  assert.equal(s2[0].score, 592778);
});
