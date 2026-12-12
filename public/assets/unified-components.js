import {blank, dataTable as table, date as englishDate, esc, evidence, formatUsd, icon, money, number, playerLink, query, teamMark, teamURL} from './ui.js';

import {isChinese, localizedDate, t} from './i18n.js?v=i18n-v1';

export {blank, esc, icon, money, number, playerLink, query, teamMark, teamURL};
export const date = iso => localizedDate(iso, englishDate);
export const dataTable = (columns, rows, caption) => table(columns.map(key=>t(key)), rows, t(caption));

export const sourceLabels = {CONTRACT:'Contract',CONTROL:'Control',PROSPECT:'Prospect',UNAVAILABLE:'Unavailable'};
import {api} from './snapshot-api.js';
export {api};

export function value(cents, exact = false) {
  const text = formatUsd(cents,{signed:true,exact});
  return text === undefined || text === null ? blank
    : `<span class="amount ${cents < 0 ? 'negative' : cents > 0 ? 'positive' : ''}">${esc(text)}</span>`;
}

export function chips(player, period = false) {
  const start = player.covered_years[0], end = player.covered_years.at(-1);
  const span = period && start ? ` · ${start}${end!==start ? '–'+end : ''}` : '';
  return `<span class="sv-chips"><span class="sv-chip source-${esc(player.source.toLowerCase())}">${t(sourceLabels[player.source])}${span}</span>`+
    player.flags.map(mark=>`<span class="sv-chip secondary-chip">${esc(t(mark))}</span>`).join('')+'</span>';
}

export function heading(title, sub = '') {
  return `<header class="unified-heading"><h1>${esc(title)}</h1>${sub ? '<p>'+esc(sub)+'</p>' : ''}</header>`;
}

export function identity(player, {logo=true}={}) {
  return `<span class="unified-identity">${logo?teamMark(player.team_id,player.team_abbr):''}<span>${playerLink(player.mlbam,player.name)}
    <small>${esc([player.position,player.team_abbr].filter(Boolean).join(' · '))}</small></span></span>`;
}

export function detailsTrigger(id, label = 'Annual') {
  return `<details class="unified-expansion" data-player-details="${esc(id)}"><summary>${esc(t(label))}</summary>`+
    '<div class="expansion-body" aria-live="polite"></div></details>';
}

export function detailContent(data, extended = false) {
  const {player,annual,payments,prospect,sources} = data;
  const evidenceLinks = sources.length ? '<details class="unified-sources"><summary>'+t('Source records')+'</summary>'+evidence(sources)+'</details>' : '';
  if (player.source==='PROSPECT') {
    return '<div class="detail-intro"><strong>'+t('Asset-level PV · no annual breakdown')+'</strong></div>'+
      dataTable(['FV rating','Age','Position','Farm rank','Top 100'],[[
        esc(prospect?.overall_grade_fv ?? '—'),esc(player.age ?? '—'),esc(player.position ?? '—'),
        esc(prospect?.pipeline_rank_org ?? '—'),esc(prospect?.pipeline_rank_top100 ?? '—')
      ]],'Prospect grade and ranking')+evidenceLinks;
  }
  const completeCost = player.guaranteed_cost_pv_cents;
  const datedCost = player.dated_cash_subtotal_pv_cents;
  const context = [
    ...(data.policy_notes ?? []).map(text => '<p>'+esc(text)+'</p>'),
    ...player.reasons.map(text => '<p>'+esc(text)+'</p>'),
    completeCost!=null ? '<p>'+t('Remaining guaranteed cash PV')+' <strong>'+money(completeCost,{exact:true})+'</strong></p>'
      : datedCost!=null ? '<p>'+t('Dated guaranteed cash subtotal')+' <strong>'+money(datedCost,{exact:true})+'</strong> · '+t('incomplete')+'</p>' : '',
  ].filter(Boolean).join('');
  const headings = ['Year','Basis',...(extended?['Base salary','Club net cost']:[]),'Proj. WAR','Cost PV','Annual SV'];
  const table = annual.length ? dataTable(headings,annual.map(row=>[
    esc(row.year),esc(row.basis)+(row.reason ? '<small class="cell-note">'+esc(row.reason)+'</small>' : ''),
    ...(extended?[money(row.base_salary_cents,{exact:true}),money(row.club_net_cost_cents,{exact:true})]:[]),
    number(row.war,2)+(row.war_status?.includes('LOW_CONFIDENCE')?'<small class="cell-note">'+t('Low-conf WAR')+''+(row.forecast_method?' · '+esc(row.forecast_method):'')+'</small>':'')+
      (row.projected_service_pv_cents!=null?'<small class="cell-note">'+t('Service PV')+' '+money(row.projected_service_pv_cents,{exact:true})+'</small>':''),
    money(row.cost_pv_cents,{exact:true})+(row.dated_service_cash_subtotal_pv_cents!=null?'<small class="cell-note">'+t('Dated subtotal')+' '+money(row.dated_service_cash_subtotal_pv_cents,{exact:true})+'</small>':''),value(row.amount_cents,true)
  ]),'Annual SV by service year') : '<p class="quiet">'+t('No eligible annual values on this snapshot.')+'</p>';
  const cash = payments.length ? '<div class="payment-block"><h4>'+t('Signing bonuses, deferred salary and other payments')+'</h4>'+
    dataTable(['Service year','Payment date','Payment','Nominal cash','Treatment'],payments.map(row=>[
      esc(row.service_year ?? t('Contract level')),esc(row.payment_date ? date(row.payment_date) : t('Pending')),
      esc(t(row.component.replaceAll('_',' ').toLowerCase())),money(row.nominal_cents,{exact:true}),esc(row.basis)
    ]),'Contract cash payments')+'</div>' : '';
  return (context?'<div class="detail-intro">'+context+'</div>':'')+table+cash+evidenceLinks;
}

export function bindDetails(root) {
  root.addEventListener('toggle',async event => {
    const details = event.target;
    if (!details.matches?.('[data-player-details]') || !details.open || details.dataset.loaded) return;
    const body = details.querySelector('.expansion-body');
    if (!body) return;
    details.dataset.loaded = 'pending';
    body.innerHTML = '<p class="quiet" role="status">'+t('Loading service years…')+'</p>';
    try {
      const data = await api('/players/'+details.dataset.playerDetails);
      body.innerHTML = detailContent(data,details.classList.contains('profile-expansion'));
      details.dataset.loaded = 'yes';
    } catch (error) {
      delete details.dataset.loaded;
      body.innerHTML = '<p role="alert">'+esc(t(error.message))+'</p>';
    }
  },true);
}

export function playerTable(items, caption, {rank=false,offset=0,compare=false}={}) {
  if (!items.length) return '<div class="empty"><h3>'+t('No matching players')+'</h3><p>'+t('Adjust your filters to broaden this view.')+'</p></div>';
  const columns = (rank?`<th scope="col" class="rank-col" aria-label="${t('Rank')}">${isChinese()?t('Rank'):'#'}</th>`:'')+
    '<th scope="col">'+t('Player')+'</th><th scope="col" class="sv-column">SV</th>'+
    (compare?'<th scope="col" class="pin-col"><span class="sr-only">'+t('Compare')+'</span></th>':'');
  const full = items.map((p,i)=>{
    const label = p.source==='PROSPECT'?'Details':'Annual';
    return `<tr data-player-row="${esc(p.mlbam)}">${rank?`<td class="rank-col">${offset+i+1}</td>`:''}
      <th scope="row">${identity(p)}</th>
      <td class="sv-column"><div class="primary-sv">${value(p.sv_cents)}${chips(p)}</div>
        <button type="button" class="expand-link" data-expand="${esc(p.mlbam)}" aria-expanded="false"
          aria-controls="expanded-${esc(p.mlbam)}" aria-label="${esc(t(label==='Annual'?'Annual for {name}':'Details for {name}',{name:p.name}))}"><span aria-hidden="true">▸</span> ${t(label)}</button></td>
      ${compare?`<td class="pin-col"><button type="button" class="icon-button pin" data-pin="${esc(p.mlbam)}"
         aria-label="${esc(t('Compare {name}',{name:p.name}))}" aria-pressed="false">${icon('plus')}</button></td>`:''}</tr>
      <tr class="inline-detail" hidden id="expanded-${esc(p.mlbam)}"><td colspan="${2+Number(rank)+Number(compare)}" data-inline-body></td></tr>`;
  }).join('');
  return `<div class="unified-table"><table aria-label="${esc(caption)}"><thead><tr>${columns}</tr></thead><tbody>${full}</tbody></table></div>`;
}

export function bindTable(root) {
  root.addEventListener('click',async event => {
    const button = event.target.closest('[data-expand]');
    if (!button) return;
    const row = button.closest('tr').nextElementSibling;
    row.hidden = !row.hidden;
    button.setAttribute('aria-expanded',String(!row.hidden));
    button.querySelector('span').textContent = row.hidden ? '▸' : '▾';
    if (row.hidden || row.dataset.loaded) return;
    const body = row.querySelector('[data-inline-body]');
    row.dataset.loaded = 'pending';
    body.innerHTML = '<p class="quiet" role="status">'+t('Loading details…')+'</p>';
    try {
      body.innerHTML = detailContent(await api('/players/'+button.dataset.expand));
      row.dataset.loaded = 'yes';
    } catch (error) {
      delete row.dataset.loaded;
      body.innerHTML = '<p role="alert">'+esc(t(error.message))+'</p>';
    }
  });
}

export function selectOptions(values, current) {
  return values.map(([key,label])=>`<option value="${esc(key)}"${String(key)===String(current)?' selected':''}>${esc(label)}</option>`).join('');
}
