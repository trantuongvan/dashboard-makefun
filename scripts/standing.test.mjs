import test from "node:test";
import assert from "node:assert/strict";
import {readStanding,readSchedule} from "../api/standing.js";

const entry = {submissionId:"selected"};
test("a blind round exposes only the published schedule, even if results are present",()=>{
  const blind_rounds={rounds:4,judged:1,judging:{round:2},next_at:"2026-12-16T22:00:00Z"};
  assert.deepEqual(readSchedule({blind_rounds,results:[{rank:7}]}),{
    status:"rounds",total:4,judged:1,judging:2,nextAt:blind_rounds.next_at
  });
  assert.equal(readSchedule({}).status,"hidden");
});
const row = {handle:"me",ranked:true,rank:1,submission_id:"selected"};
const board = {phase:{scores_visible:true},entries:[row,{...row,handle:"other",rank:2},{ranked:false}]};
test("return only the selected entry's standing and ranked field size",()=>{
  const result = readStanding(board,entry,"me");
  assert.equal(result.rank,1);
  assert.equal(result.fieldSize,2);
  assert.equal(result.submissionId,"selected");
  assert.equal(result.entries,undefined);
});
test("reject old submissions, ambiguous and blind leaderboards",()=>{
  assert.equal(readStanding(board,{submissionId:"old"},"me").status,"mismatch");
  assert.equal(readStanding({...board,entries:[row,row]},entry,"me").status,"mismatch");
  assert.equal(readStanding({...board,phase:{}},entry,"me").status,"hidden");
});
test("unranked entries are never treated as first",()=>{
  assert.equal(readStanding({...board,entries:[{...row,ranked:false}]},entry,"me").status,"pending");
});
