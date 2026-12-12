// Compare against the frozen V7 worksheet, which also tallies integer USD cents.
const MAX_TRANSFER = 1_000_000_000_000;

const total = amounts => Object.values(amounts).reduce((sum,value) => sum + value,0);

export function evaluateTrade(teams, players, draft) {
  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) throw new Error('Send a trade worksheet.');
  const {clubs,assets} = draft;
  if (!Array.isArray(clubs) || clubs.length < 2 || clubs.length > 3 ||
      clubs.some(club => !teams.has(club)) || new Set(clubs).size !== clubs.length) {
    throw new Error('Choose two or three distinct clubs.');
  }
  if (!Array.isArray(assets) || assets.length > 40) throw new Error('A worksheet supports up to 40 assets.');
  const boxes = new Map(clubs.map(club => [club,{incoming:{},outgoing:{},missing_in:0,missing_out:0}]));
  const selected = [], seen = new Set();
  for (const asset of assets) {
    if (!asset || typeof asset !== 'object' || Array.isArray(asset)) throw new Error('Invalid transfer.');
    const {kind,from:from_team,to:to_team} = asset;
    if (!boxes.has(from_team) || !boxes.has(to_team) || from_team === to_team) {
      throw new Error('Choose different sending and receiving clubs in this worksheet.');
    }
    let amount_cents, source;
    if (kind === 'player') {
      const {mlbam} = asset, player = players.get(mlbam);
      if (!player?.trade_eligible || player.admission === 'FREE_AGENT' || player.team_id !== from_team) {
        throw new Error('This player is unavailable from the selected sending club.');
      }
      if (seen.has(mlbam)) throw new Error('A player can appear only once in a worksheet.');
      seen.add(mlbam);
      amount_cents = player.sv_cents;
      source = player.source;
      selected.push({kind,mlbam,from_team,to_team,player,amount_cents,source});
    } else if (kind === 'cash') {
      amount_cents = asset.cents;
      if (!Number.isSafeInteger(amount_cents) || amount_cents <= 0 || amount_cents > MAX_TRANSFER) {
        throw new Error('Enter a positive cash amount up to $10 billion.');
      }
      source = 'CASH';
      selected.push({kind,from_team,to_team,amount_cents,source});
    } else {
      throw new Error('Unknown asset type.');
    }
    const from = boxes.get(from_team), to = boxes.get(to_team);
    if (amount_cents === null) {
      from.missing_out++;
      to.missing_in++;
    } else {
      if (!Number.isSafeInteger(amount_cents)) throw new Error('Invalid snapshot amount.');
      from.outgoing[source] = (from.outgoing[source] ?? 0) + amount_cents;
      to.incoming[source] = (to.incoming[source] ?? 0) + amount_cents;
    }
  }
  const results = clubs.map(team_id => {
    const box = boxes.get(team_id);
    const received_cents = total(box.incoming), sent_cents = total(box.outgoing);
    const known_net_cents = received_cents - sent_cents;
    if (![received_cents,sent_cents,known_net_cents].every(Number.isSafeInteger)) {
      throw new Error('Trade totals exceed the supported cent range.');
    }
    const net_cents = box.missing_in || box.missing_out ? null : known_net_cents;
    return {team_id,received_cents,sent_cents,known_net_cents,net_cents,...box};
  });
  if (results.reduce((sum,row) => sum + row.known_net_cents,0) !== 0) throw new Error('Unbalanced worksheet.');
  const complete = results.every(row => row.net_cents !== null);
  return {assets:selected,clubs:results,complete,net_sum_cents:complete ? 0 : null};
}
