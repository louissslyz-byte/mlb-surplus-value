import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { api } from '../public/assets/snapshot-api.js';

const data = new URL('../public/data/', import.meta.url);
const load = async (path,base=data) => JSON.parse(await readFile(new URL(path,base),'utf-8'));
const reads = [];
globalThis.fetch = async path => {
  assert.match(path,/^\/data\//);
  reads.push(path);
  const body = await readFile(new URL(path.slice(6),data),'utf-8');
  return new Response(body,{headers:{'Content-Type':'application/json'}});
};
const meta = await api('/meta');
assert.equal(meta.priced,1291);
assert.deepEqual(meta.counts,{CONTRACT:275,CONTROL:316,PROSPECT:700,UNAVAILABLE:10367});
const shards = await readdir(new URL('details/',data));
assert.deepEqual(shards,Array.from({length:100},(_,i)=>String(i).padStart(2,'0')+'.json'));
const {fields,players,optional} = await load('players-index.json');
const ids = new Map(players.map(row => {
  const player = Object.fromEntries(fields.flatMap((field,i) =>
    optional.includes(field) && row[i] === null ? [] : [[field,row[i]]]));
  return [player.mlbam,player];
}));
assert.equal(ids.size,11658);
let checked = 0;
const freeAgents = [];
for (const name of shards) {
  for (const [id,profile] of Object.entries(await load('details/'+name))) {
    assert.equal(id.slice(-2).padStart(2,'0')+'.json',name);
    assert.deepEqual(profile.player,ids.get(id));
    if (profile.player.admission === 'FREE_AGENT') {
      assert.equal(profile.player.sv_cents,null);
      assert.equal(profile.player.trade_eligible,false);
      assert(profile.annual.every(row=>row.amount_cents===null));
      freeAgents.push(id);
    }
    checked++;
  }
}
assert.equal(checked,11658);
assert.equal(freeAgents.length,822);

const {teams,farm_rankings} = await api('/teams');
assert.equal(teams.length,30);
assert.equal(farm_rankings.length,30);
for (const team of teams) {
  const snapshot = await api('/teams/'+team.id);
  assert.deepEqual(snapshot.team,team);
  assert.deepEqual(snapshot.farm,farm_rankings.find(farm=>farm.team_id===team.id));
  for (const [kind,filters] of Object.entries({roster:{mode:'roster'},farm_players:{mode:'farm'}})) {
    assert.deepEqual(snapshot[kind],await api('/players',{...filters,team:team.id,limit:100}));
  }
}
const evaluate = draft => api('/trades',{}, {method:'POST',body:JSON.stringify(draft)});
const invalidAsset = /This player is unavailable from the selected sending club/;
for (const mlbam of freeAgents) {
  await assert.rejects(evaluate({clubs:[142,144],assets:[{kind:'player',mlbam,from:142,to:144}]}),invalidAsset);
  assert.equal((await api('/players',{mode:'trade',team:142,q:mlbam})).total,0);
}
const expected = await load('v7-parity.json', new URL('./',import.meta.url));
for (const fixture of expected.search) {
  if ('error' in fixture) await assert.rejects(api('/players',fixture.query),{message:fixture.error});
  else {
    const value = await api('/players',fixture.query);
    assert.deepEqual({...value,items:value.items.map(p=>p.mlbam)},fixture.value);
  }
}
for (const fixture of expected.trade) {
  if ('error' in fixture) await assert.rejects(evaluate(fixture.draft),{message:fixture.error});
  else assert.deepEqual(await evaluate(fixture.draft),fixture.value);
}

const before = reads.length;
const start = performance.now();
for (let i=0;i<200;i++) await api('/players',{q:i%2===0?'a':'Tena',offset:i%40});
assert.equal(reads.length,before);
console.log(JSON.stringify({players:checked,freeAgentRejections:freeAgents.length,teams:teams.length,shards:shards.length,
  pythonSearchCases:expected.search.length,pythonTradeCases:expected.trade.length,
  meanWarmSearchMs:(performance.now()-start)/200,networkRequestsForWarmSearch:0},null,2));
