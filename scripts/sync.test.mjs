import test from "node:test";
import assert from "node:assert/strict";
import {applyStanding, checkStandings, mergeSnapshot, updateCompetition} from "../public/sync.js";
import {standingIndex,serveStanding} from "../api/standing.js";
import live from "../api/live.js";

const checkedAt = "2026-12-17T15:00:00Z";
const result = {status:"ranked",submissionId:"v2",rank:3,fieldSize:2303,checkedAt,updatedAt:checkedAt,source:"dev_board"};
const entry = () => ({slug:"sprint",state:"open",submissionId:"v2",rankInfo:{rank:4,source:"ranked",updatedAt:"2026-12-17T11:13:00Z"}});
const payload = x => ({account:{handle:"me"},participated:[x]});

test("include notification-only and previously unranked entries in the overview",()=>{
  const d = payload(entry());
  d.participated.push({...entry(),slug:"new",rankInfo:null},{...entry(),slug:"closed",state:"ended"});
  assert.deepEqual([...standingIndex(d).entries.keys()],["sprint","new"]);
});

test("keep verified rank across reloads, except after submission or account changes",()=>{
  const x = entry();
  assert.ok(applyStanding(x,result));
  assert.equal(mergeSnapshot(payload(x),payload(entry())).participated[0].rankInfo.rank,3);
  const next = payload({...entry(),submissionId:"v3",rankInfo:null});
  assert.equal(mergeSnapshot(payload(x),next).participated[0].rankInfo,null);
  const other = {...payload(entry()),account:{handle:"other"}};
  assert.equal(mergeSnapshot(payload(x),other).participated[0].rankInfo.rank,4);
});

test("ignore late replies and never attach another submission's rank",()=>{
  const x = entry();
  applyStanding(x,result);
  assert.equal(applyStanding(x,{...result,rank:1,submissionId:"v1"}),false);
  assert.equal(applyStanding(x,{...result,rank:5,checkedAt:"2026-12-17T12:00:00Z"}),false);
  assert.equal(x.rankInfo.rank,3);
});

test("a confirmed mismatch or pending entry clears its old rank even after reloading",()=>{
  for (const status of ["mismatch","pending"]) {
    const x = entry();
    applyStanding(x,{status,submissionId:"v2",checkedAt});
    assert.equal(x.rankInfo,null);
    assert.equal(mergeSnapshot(payload(x),payload(entry())).participated[0].rankInfo,null);
  }
});

test("blind schedule cannot replace a personal round result",()=>{
  const x = {...entry(),blindRounds:true};
  assert.equal(applyStanding(x,result),false);
  assert.ok(applyStanding(x,{status:"rounds",judged:2,checkedAt,submissionId:"v2"}));
  assert.equal(x.rankInfo.rank,4);
  assert.equal(x.schedule.judged,2);
});

test("one offline board leaves its saved rank and does not block remaining checks",async()=>{
  const rows = Array.from({length:11},entry);
  let running=0, peak=0;
  await checkStandings(rows,async x=>{
    running++;
    peak=Math.max(peak,running);
    await Promise.resolve();
    running--;
    if (x===rows[1]) throw Error("offline");
    return result;
  });
  assert.equal(peak,4);
  assert.equal(rows[1].checkFailed,true);
  assert.equal(rows[1].rankInfo.rank,4);
  assert.equal(rows.filter(x=>x.rankInfo.rank===3).length,10);
});

test("zero totals and expired deadlines replace old values without undoing a win",()=>{
  const x = {...entry(),potUsd:2,paidPlaces:10,submissionCount:100};
  updateCompetition(x,{pot:0,paidPlaces:0,submissionCount:0,phase:"EXPIRED"});
  assert.deepEqual([x.potUsd,x.paidPlaces,x.submissionCount,x.state],[0,0,0,"ended"]);
  x.state="won";
  updateCompetition(x,{phase:"OPEN_NOW"});
  assert.equal(x.state,"won");
});

test("overlapping checks share a fetch, returning only verified rank data",async t=>{
  const index = standingIndex(payload(entry()));
  const fetch = t.mock.method(globalThis,"fetch",async()=>Response.json({
    phase:{scores_visible:true},entries:[{handle:"me",submission_id:"v2",rank:1,ranked:true}]
  }));
  const check = () => serveStanding({method:"GET",url:"/?slug=sprint"},{
    setHeader(){},end(s){
      const data=JSON.parse(s);
      assert.equal(data.rank,1);
      assert.ok(data.checkedAt);
      assert.equal(data.entries,undefined);
    }
  },index);
  await Promise.all([check(),check()]);
  assert.equal(fetch.mock.callCount(),1);
});

test("an incomplete competition list cannot be reported as a successful sync",async t=>{
  t.mock.method(globalThis,"fetch",async()=>Response.json({items:[{slug:"sprint"}],next_cursor:"more"}));
  let output;
  await live({method:"GET"},{setHeader(){},end(s){output=JSON.parse(s)}});
  assert.equal(output.ok,false);
  assert.equal(output.competitions,null);
});
