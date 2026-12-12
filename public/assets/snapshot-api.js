import { evaluateTrade } from './snapshot-trade.js';

const cache = new Map();

function json(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch('/data/' + path, { headers: { Accept: 'application/json' } })
      .then(response => {
        if (!response.ok) throw new Error('The snapshot could not be loaded.');
        return response.json();
      }).catch(error => {
        cache.delete(path);
        throw error;
      }));
  }
  return cache.get(path);
}

export const readDeployment = () => json('deployment.json');

let directory;
function playerIndex() {
  if (!directory) {
    directory = json('players-index.json').then(({fields, players, optional}) => {
      const omitNull = new Set(optional);
      const all = players.map(row => Object.fromEntries(fields.flatMap((field, i) =>
        row[i] === null && omitNull.has(field) ? [] : [[field, row[i]]])));
      return {all, byId:new Map(all.map(player => [player.mlbam, player]))};
    }).catch(error => {
      directory = undefined;
      throw error;
    });
  }
  return directory;
}

const sources = new Set(['ALL','CONTRACT','CONTROL','PROSPECT','UNAVAILABLE']);
const modes = new Set(['players','rankings','trade','roster','farm']);
const clubModes = new Set(['trade','roster','farm']);

function nameKey(value) {
  return (value.normalize('NFKD').toLowerCase().replace(/ß/g,'ss').replace(/\p{M}/gu,'')
    .match(/[a-z0-9]+/g) ?? []).join(' ');
}

function integer(value) {
  const text = String(value).trim();
  if (!/^[+-]?[0-9](?:_?[0-9])*$/.test(text)) return NaN;
  return Number(text.replaceAll('_',''));
}

function directoryItems(players, clubs, params) {
  const source = params.source ?? 'ALL', mode = params.mode ?? 'rankings';
  const team = params.team ? integer(params.team) : null;
  const offset = integer(params.offset ?? 0), limit = integer(params.limit ?? 40);
  if (!sources.has(source)) throw new Error('Unknown SV source.');
  if (!(offset >= 0 && offset <= 100000 && limit >= 1 && limit <= 100) ||
      team !== null && !clubs.has(team)) throw new Error('Invalid team or page.');
  if (!modes.has(mode)) throw new Error('Unknown catalogue mode.');
  if (clubModes.has(mode) && team === null) throw new Error('Choose a club.');
  const word = nameKey(String(params.q ?? ''));
  const items = [];
  let total = 0;
  // V7's order is precomputed once in the export, including all tiebreakers.
  for (const p of players) {
    if ((team !== null && p.team_id !== team) || (source !== 'ALL' && p.source !== source) ||
        (params.position && p.position !== params.position) ||
        (String(params.verified) === '1' && p.basis !== 'COMPLETE_VERIFIED') ||
        (word && !p.search_name.includes(word) && word !== p.mlbam) ||
        (mode === 'rankings' && p.sv_cents === null && !word && source !== 'UNAVAILABLE') ||
        (mode === 'trade' && !p.trade_eligible) || (mode === 'roster' && !p.roster_40) ||
        (mode === 'farm' && (p.roster_40 || !p.farm_list))) continue;
    if (total >= offset && items.length < limit) items.push(p);
    total += 1;
  }
  return {items,total,limit,offset};
}

export async function api(path, parameters = {}, options = {}) {
  if (path === '/meta') return json('meta.json');
  if (path === '/teams') return json('teams.json');
  const club = /^\/teams\/(\d+)$/.exec(path)?.[1];
  if (club) {
    const meta = await json('meta.json');
    if (!meta.teams.some(team => team.id === Number(club))) throw new Error('Unified SV route not found.');
    return json('teams/' + Number(club) + '.json');
  }
  const mid = /^\/players\/(\d+)$/.exec(path)?.[1];
  if (mid) {
    const shard = await json('details/' + mid.slice(-2).padStart(2,'0') + '.json');
    if (!Object.hasOwn(shard,mid)) throw new Error('Unified SV route not found.');
    return shard[mid];
  }
  if (path === '/players' || path === '/trades') {
    const [meta,index] = await Promise.all([json('meta.json'),playerIndex()]);
    const clubs = new Set(meta.teams.map(team => team.id));
    if (path === '/players') {
      const filters = Object.fromEntries(Object.entries(parameters).filter(([,value]) => value != null && value !== ''));
      return directoryItems(index.all,clubs,filters);
    }
    return evaluateTrade(clubs,index.byId,JSON.parse(options.body));
  }
  throw new Error('Unified SV route not found.');
}
