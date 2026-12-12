import {action as link, panelTitle as panel, routes} from './ui.js';
import {languageSwitch, setLanguage, t} from './i18n.js?v=i18n-v1';
import {readDeployment} from './snapshot-api.js';
import {
  api, bindDetails, bindTable, chips, dataTable, date, esc, heading, icon, identity,
  money, playerTable, query, selectOptions, sourceLabels, teamMark, teamURL, value,
} from './unified-components.js?v=i18n-v1';
import {mountTrade} from './unified-trade.js?v=i18n-v1';

const action = (href,label,style) => link(href,t(label),style);
const panelTitle = (title,sub) => panel(t(title),sub);
const navLabel = label => t(label);
const main = document.querySelector('#main');
const dialog = document.querySelector('#search-dialog');
const pathname = location.pathname.replace(/\/$/,'') || '/';
const params = Object.fromEntries(new URL(location.href).searchParams);
delete params.lang;
const description = 'Explore MLB contract, control, and prospect values in the December 2 snapshot.';
function localizeDocument() {
  document.querySelector('.skip').textContent=t('Skip to main content');
  document.querySelector('meta[name="description"]').content=t(description);
  const loader=main.querySelector('.loader');
  if (loader) loader.textContent=t('Loading the December 2 snapshot…');
}
localizeDocument();
let selected = [];
try {
  const stored = JSON.parse(localStorage.getItem('unified-compare') ?? '[]');
  if (Array.isArray(stored)) selected = [...new Set(stored.filter(id=>typeof id==='string' && /^\d+$/.test(id)))].slice(0,4);
} catch {}
const setCompare = values => {
  selected = values;
  try { localStorage.setItem('unified-compare',JSON.stringify(values)); } catch {}
};

function shell(meta, deployment) {
  const active = routes.find(([href])=>href==='/'?pathname===href:pathname===href||pathname.startsWith(href+'/'));
  const nav = routes.filter(([href])=>href!=='/prospects').map(([href,label,mark])=>
    `<a href="${href}"${active?.[0]===href?' aria-current="page"':''}>${icon(mark)}<span>${esc(navLabel(label))}</span></a>`).join('');
  const rail = document.querySelector('#rail');
  rail.innerHTML = '<a class="brand" href="/" aria-label="'+t('MLB Surplus Value home')+'"><span class="brand-mark"><i></i></span><span>MLB SURPLUS<small>VALUE</small></span></a>'+
    '<nav id="primary-nav" aria-label="'+t('Main navigation')+'">'+nav+'</nav>'+
    '<div class="rail-end"><i class="dot"></i><div>'+esc(t(deployment.label))+'<small>'+esc(date(meta.snapshot_date))+' (ET)</small></div></div>';
  const top = document.querySelector('#topbar');
  top.innerHTML = '<div class="top-left"><button class="icon-button nav-toggle" type="button" data-menu aria-label="'+t('Toggle navigation')+'" aria-expanded="'+document.body.classList.contains('nav-open')+'">'+
    icon('menu')+'</button><span>'+esc(navLabel(active?.[1]??'Player analysis'))+'<small class="snapshot-label">'+esc(t(deployment.label))+'</small></span></div>'+
    '<div class="top-right"><button class="global-search" type="button" data-global-search aria-label="'+t('Search players')+'">'+icon('search')+
    '<span>'+t('Search players')+'</span><kbd>/</kbd></button>'+languageSwitch()+'<span class="top-date"><i class="dot"></i>'+esc(date(meta.valuation_date))+'</span></div>';
  document.querySelector('#footer').innerHTML = '<span>MLB Surplus Value</span><span>'+esc(meta.id)+' · '+esc(date(meta.snapshot_date))+' (ET)</span>';
  const toggle = top.querySelector('[data-menu]');
  toggle.addEventListener('click',() => {
    const opened = document.body.classList.toggle('nav-open');
    toggle.setAttribute('aria-expanded',String(opened));
  });
  top.querySelector('[data-global-search]').addEventListener('click',()=>searchDialog());
}

document.addEventListener('keydown',event=>{
  if (event.key==='/'&&!event.target.matches('input,select,textarea')&&!document.querySelector('dialog[open]')) {
    event.preventDefault();
    searchDialog();
  }
});

let selectSearchPlayer;
function searchDialog(onSelect = null, input = '') {
  selectSearchPlayer=onSelect;
  dialog.innerHTML = '<div class="dialog-heading"><h2 id="player-search-title">'+t('Find a player')+'</h2>'+languageSwitch()+'<button class="icon-button" data-close aria-label="'+t('Close search')+'">'+
    icon('close')+'</button></div><label class="unified-field">'+t('Player name or MLBAM')+'<input type="search" autocomplete="off"></label>'+
    '<div class="search-results" aria-live="polite"></div>';
  const field = dialog.querySelector('input');
  const list = dialog.querySelector('.search-results');
  let timer, sequence = 0;
  field.addEventListener('input',()=>{
    const seq=++sequence;
    clearTimeout(timer);
    const q=field.value.trim();
    if (!q) { list.replaceChildren(); return; }
    timer=setTimeout(async()=>{
      try {
        const {items}=await api('/players',{mode:'players',q,limit:12});
        if (seq!==sequence||!dialog.open||!list.isConnected) return;
        list.innerHTML=items.length?items.map(p=>onSelect
          ? `<button type="button" class="search-option" data-pick="${esc(p.mlbam)}">${esc(p.name)} <small>${esc(p.team_abbr??'')}</small></button>`
          : `<a class="search-option" href="/players/${esc(p.mlbam)}">${esc(p.name)} <small>${esc(p.team_abbr??'')}</small></a>`).join('')
          : '<p class="quiet">'+t('No matching players.')+'</p>';
      } catch(error) {
        if (seq===sequence) list.textContent=t(error.message);
      }
    },160);
  });
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  list.onclick=event=>{
    const pick=event.target.closest('[data-pick]');
    if (pick) { dialog.close(); onSelect(pick.dataset.pick); }
  };
  dialog.setAttribute('aria-labelledby','player-search-title');
  if (!dialog.open) dialog.showModal();
  field.value=input;
  if (input) field.dispatchEvent(new Event('input'));
  field.focus();
}

function home(meta) {
  const n = new Intl.NumberFormat('en-US');
  return `<section class="hero unified-hero">
    <img class="hero-photo" src="/assets/freddie-freeman-at-bat.jpg" alt="" fetchpriority="high">
    <div class="hero-content"><div class="hero-eye"><span></span> ${t('DECEMBER 2, 2026 · LOCKOUT SNAPSHOT')}</div>
      <h1>MLB Surplus Value</h1><p>${t('Explore contracts, team control, and prospect assets through a single estimated value for each player.')}</p>
      <div class="hero-actions">${action('/rankings','Unified Rankings','primary')}${action('/teams','Teams & Farm','ghost')}${action('/trade','Trade Simulator','ghost')}</div>
    </div>
    <p class="hero-credit"><a href="https://commons.wikimedia.org/wiki/File:Dodgers_at_Nationals_(53677188045).jpg" target="_blank" rel="noopener noreferrer">Joe Glorioso / All-Pro Reels</a> <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 2.0 · cropped</a></p>
  </section>
  <section class="panel coverage-panel" aria-label="${t('Unified SV coverage')}">
    <div><h2>${t('Unified SV coverage')}</h2><strong>${n.format(meta.priced)}</strong><p>${t('players with a published SV')}</p></div>
    <dl>${['CONTRACT','CONTROL','PROSPECT'].map(key=>'<div><dt>'+t(sourceLabels[key])+'</dt><dd>'+n.format(meta.counts[key])+'</dd></div>').join('')}</dl>
  </section>`;
}

async function directory(meta,mode) {
  const ranks = mode==='rankings';
  const filters = {...params,mode};
  const result = await api('/players',filters);
  const page = off=>query({...params,offset:off||null});
  const teams = [['',t('All clubs')],...meta.teams.map(t=>[t.id,t.name])];
  const sources = [['',t('All')],...Object.entries(sourceLabels).filter(([key])=>!ranks||key!=='UNAVAILABLE').map(([key,label])=>[key,t(label)])];
  const title = t(ranks?'Unified Rankings':'Players');
  const hasSearch = Boolean(params.q?.trim());
  return heading(title,t(ranks?'One value per player, ranked across MLB clubs and farms.':'Search the full snapshot, including players with unavailable SV.'))+
    `<section class="panel unified-list"><form class="unified-filters" aria-label="${t(ranks?'Filter rankings':'Filter players')}">
      <label class="unified-field player-filter-field">${t('Player')}<input type="search" name="q" value="${esc(params.q??'')}" placeholder="${t('Name or MLBAM')}"></label>
      <label class="unified-field">${t('Club')}<select name="team">${selectOptions(teams,params.team??'')}</select></label>
      <label class="unified-field">${t('Position')}<select name="position">${selectOptions([['',t('All positions')],...meta.positions.map(p=>[p,p])],params.position??'')}</select></label>
      <label class="unified-field">${t('Source')}<select name="source">${selectOptions(sources,params.source??'')}</select></label>
      <label class="verified-filter"><input type="checkbox" name="verified" value="1"${params.verified==='1'?' checked':''}> ${t('Verified contracts only')}</label>
      <button class="button primary" type="submit">${t('Apply')}</button>
    </form><div class="list-summary"><span>${t(result.total===1?'{n} player':'{n} players',{n:result.total.toLocaleString('en-US')})}</span>
    ${ranks&&!hasSearch?'<a href="/players">'+t('Browse players with unavailable SV')+'</a>':''}</div>
    ${playerTable(result.items,title,{rank:ranks&&!hasSearch,offset:result.offset,compare:true})}
    <nav class="list-pages" aria-label="${t('Pagination')}">
      ${result.offset?'<a class="button secondary" href="'+page(Math.max(0,result.offset-result.limit))+'">'+t('Previous')+'</a>':''}
      ${result.offset+result.items.length<result.total?'<a class="button secondary" href="'+page(result.offset+result.limit)+'">'+t('Next')+'</a>':''}
    </nav></section>`;
}

async function teams() {
  const {teams,farm_rankings:farm} = await api('/teams');
  const clubs = Object.groupBy(teams,t=>t.league+' '+t.division);
  return heading(t('Teams'),t('30 clubs and their dated farm-system coverage.'))+
    '<section class="unified-teams">'+Object.entries(clubs).map(([title,list])=>
      '<section class="panel club-panel"><h2>'+esc(title)+'</h2>'+list.map(t=>
        `<a class="club-link" href="${teamURL(t.id)}">${teamMark(t.id,t.abbreviation)}<span>${esc(t.name)}</span>${icon('arrow')}</a>`).join('')+
      '</section>').join('')+'</section>'+
    '<section class="panel farm-board" id="farm-rankings">'+panelTitle('Farm Rankings',t('Frozen farm-system SV · {amount} across 30 clubs',{amount:money(farm.reduce((total,f)=>total+(f.pure_prospect_farm_sv_cents??0),0),{exact:true})}))+
    dataTable(['Rank','Club','Farm SV','Priced'],farm.map((f,i)=>[esc(i+1),
      `<a class="farm-club" href="${teamURL(f.team_id)}#farm-players">${teamMark(f.team_id,teams.find(t=>t.id===f.team_id)?.abbreviation)}${esc(f.team_name)}</a>`,
      money(f.pure_prospect_farm_sv_cents,{exact:true}),esc(f.pure_prospect_count)]),'Farm Rankings')+'</section>';
}

async function team(id) {
  const d = await api('/teams/'+id);
  return `<section class="unified-heading club-heading">${teamMark(d.team.id,d.team.abbreviation)}<div><h1>${esc(d.team.name)}</h1>
    <p>${t('December 2 roster and farm snapshot')}</p></div></section>`+
    '<section class="panel unified-list">'+panelTitle('40-man roster')+playerTable(d.roster.items,t('40-man roster'),{compare:true})+'</section>'+
    '<section class="panel unified-list team-farm" id="farm-players">'+
      panelTitle('Farm prospects',t('Farm system SV · {amount}',{amount:money(d.farm.pure_prospect_farm_sv_cents,{exact:true})}))+
      playerTable(d.farm_players.items,t('Farm prospects'),{compare:true})+'</section>';
}

async function player(id) {
  const {player:p} = await api('/players/'+id);
  const isProspect = p.source==='PROSPECT';
  return `<section class="panel player-hero"><div class="player-title">${teamMark(p.team_id,p.team_abbr)}<div><h1>${esc(p.name)}</h1>
      <p>${[p.team_id ? '<a href="'+teamURL(p.team_id)+'">'+esc(p.team)+'</a>' : '',p.position?esc(p.position):'',p.age!=null?esc(t('Age {age}',{age:p.age})):''].filter(Boolean).join(' · ')}</p></div>
      <button class="button secondary pin" data-pin="${esc(p.mlbam)}" aria-pressed="false">${t('Compare player')}</button></div>
    <div class="profile-value"><span>SV</span><strong>${p.sv_cents===null?t('Unavailable'):value(p.sv_cents)}</strong>${chips(p,true)}</div>
    ${p.sv_cents===null?'<div class="player-reasons">'+p.reasons.slice(0,2).map(s=>'<p>'+esc(s)+'</p>').join('')+
      (p.guaranteed_cost_pv_cents!=null?'<p>'+t('Remaining guaranteed cash PV')+' <strong>'+money(p.guaranteed_cost_pv_cents)+'</strong></p>':'')+'</div>':''}
    ${isProspect?'<p class="quiet">'+t('Asset-level PV · no annual breakdown')+'</p>':''}</section>
    <details class="panel unified-expansion profile-expansion" data-player-details="${esc(p.mlbam)}"><summary>${t(isProspect?'Prospect Rating & Evidence':'Annual SV & Cash Breakdown')}</summary>
      <div class="expansion-body" aria-live="polite"></div></details>`;
}

async function compare() {
  const cards = await Promise.all(selected.map(id=>api('/players/'+id).catch(()=>null)));
  const display = cards.filter(Boolean);
  return heading(t('Compare'),t('Compare up to four players using the same primary SV rules.'))+
    '<div class="compare-actions"><button class="button primary" data-compare-add'+(selected.length>=4?' disabled':'')+'>'+t('Add player')+'</button> '+
    (selected.length?'<button class="button secondary" data-compare-clear>'+t('Clear all')+'</button>':'')+'</div>'+
    (display.length?'<div class="unified-compare">'+display.map(({player:p})=>`<section class="panel compare-card">${identity(p)}
      <strong class="compare-sv">${value(p.sv_cents)}</strong>${chips(p,true)}
      <details class="unified-expansion" data-player-details="${esc(p.mlbam)}"><summary>${t(p.source==='PROSPECT'?'Rating details':'Annual')}</summary><div class="expansion-body"></div></details>
      <button class="button secondary" data-pin="${esc(p.mlbam)}">${esc(t('Remove {name}',{name:p.name}))}</button></section>`).join('')+'</div>':
      '<div class="empty"><h3>'+t('No players selected')+'</h3><p>'+t('Add players here or select them on a list.')+'</p></div>');
}

const methodDownloads = [
  ["guarantee-coverage.csv", "Contract coverage"],
  ["signed-contract-coverage.csv", "Signed contract coverage"],
  ["guarantee-annual.csv", "Annual values"],
  ["lockout-contract-diff.csv", "Snapshot changes"],
  ["lockout-farm-summary.csv", "Farm summary"],
];

function methodology() {
  return heading(t('Methodology'),t("Estimated surplus value on the December 2, 2026 snapshot."))+
    `<section class="panel method-panel">
      <h2>${t("How SV is selected")}</h2>
      <ol>
      <li>${t("<strong>Contract</strong> \u00b7 remaining guaranteed contract SV. Verified estimates have priority over the optional cost estimate. First player decisions and low-confidence projections are marked.")}</li>
      <li>${t("<strong>Control</strong> \u00b7 a complete remaining control path under the published continued-tender assumptions.")}</li>
      <li>${t("<strong>Prospect</strong> \u00b7 a single asset-level present value from the frozen prospect model.")}</li>
      </ol>
      <p>${t("Players with only partial MLB coverage retain available annual values in their details. The main SV shows a dash when the waterfall has no complete value.")}</p>
      <h2>${t("Annual figures and cash")}</h2>
      <p>${t("Open a player\u2019s service years for projected WAR, the published cost PV and the annual result. Contract-level cash can fall beyond the playing years. The model reports Estimated SV, with signed contract and team-control terms distinguished at source.")}</p>
      <h2>${t("Long-term WAR and estimated payment dates")}</h2>
      <p>${t("New service years from 2030 use the frozen BAT / SP / RP aging model and carry a low-confidence label. Six new contracts use the V6 signing-bonus date estimate. A.J. Ewing\u2019s disclosed deferred dates are used as scheduled.")}</p>
      <p>${t("Carson Benge, Adrian Morejon and Seiya Suzuki retain available annual evidence. Their complete contract values are unavailable until the deferred payment schedules are known.")}</p>
      <h2>${t("V4 control and Super Two")}</h2>
      <p>${t("Control paths use two public sources for end-of-2026 service time. We take the conservative date-adjusted range and require a single control endpoint. Salary uses the frozen M12 growth model and a flat $780,000 pre-arbitration floor.")}</p>
      <p>${t("Future Super Two cutoffs can change. Borderline players with complete paths in M12 training support use the conservative four-round scenario for main SV. Out-of-support projections are excluded. Player details show the cost PV difference from the three-round scenario.")}</p>
      <h2>${t("V5 eligibility and long-term projections")}</h2>
      <p>${t("When two dated service sources disagree, their adjusted range is eligible if both endpoints fall in the same service year and team, contract, and option evidence agree. We use the upper bound to classify arbitration. A remainder of 111 days or more uses the four-round Super Two scenario when it fits the frozen M12 model.")}</p>
      <p>${t("Eligible control terms can extend through 2032 using the accepted 2029 anchor and the frozen BAT / SP / RP model. These long-term forecasts have low confidence. A position player with at least 50 PA in a season and incidental pitching below 60 batters faced, 30 outs, and one start in every observed 2024\u20132026 season uses the BAT group. Established two-way players retain their frozen forecasts.")}</p>
      <p>${t("When long-term WAR is available and deferred payment timing remains undisclosed, annual evidence is shown and the complete contract SV stays unavailable. Farm Rankings use the frozen prospect asset ledger. An eligible player appears once in Unified Rankings, where Control takes precedence over Prospect.")}</p>
      <h2>${t("V6 contract evidence")}</h2>
      <p>${t("Contract estimates include all priced guaranteed cash up to the next player decision. Disclosed signing-bonus installments retain their payment dates. For ordinary undated signing bonuses we use the existing agreement date plus 30 days convention, and show timing assumptions in the player breakdown. A player option after the first decision remains conditional.")}</p>
      <h2>${t("V7 contract and service-time review")}</h2>
      <p>${t("Signed value uses the documented guarantee through the first player decision. Minimum-linked salaries and unresolved split contracts remain unpriced. Dated waiver, recall and injured-list records reconcile credited service with the public ledgers before the frozen M12 wage path can be applied.")}</p>
      <h2>${t("Source downloads")}</h2>
      <div class="download-links">
        ${methodDownloads.map(([file,label])=>`<a download href="/downloads/${file}">${t(label)}</a>`).join('')}
      </div>
    </section>`;
}

let updateCompare = () => {};
document.addEventListener('click',event=>{
  const pin = event.target.closest('[data-pin]');
  if (!pin) return;
  const id = pin.dataset.pin;
  if (selected.includes(id)) setCompare(selected.filter(x=>x!==id));
  else if (selected.length<4) setCompare([...selected,id]);
  else {
    document.querySelector('#announcement').textContent=t('Remove a player before adding another.');
    return;
  }
  document.querySelector('#announcement').textContent=t('Comparison updated.');
  updateCompare();
});
document.addEventListener('load',event=>{
  if (!event.target.matches?.('img[data-team-logo]')) return;
  event.target.hidden=false;
  event.target.parentElement.classList.add('has-logo');
},true);
bindDetails(main);
bindTable(main);

(async()=>{
  const [meta, deployment] = await Promise.all([api('/meta'), readDeployment()]);
  shell(meta, deployment);
  const [kind,id] = pathname.split('/').slice(1);
  let renderSequence=0;
  let refreshTrade;
  async function render({keepView=false}={}) {
    if (kind==='trade') {
      if (refreshTrade) refreshTrade();
      else refreshTrade=mountTrade(main,meta.teams);
      document.title=t('Trade Simulator')+' | MLB Surplus Value';
      return;
    }
    const sequence=++renderSequence;
    const openDetails=keepView ? [...main.querySelectorAll('[data-player-details][open]')] : [];
    const expanded=keepView ? [...main.querySelectorAll('[data-expand][aria-expanded="true"]')] : [];
    const draft=keepView && main.querySelector('.unified-filters')
      ? new FormData(main.querySelector('.unified-filters')) : null;
    let view;
    if (!kind) view=home(meta);
    else if (kind==='rankings' || kind==='players'&&!id) view=await directory(meta,kind);
    else if (kind==='players') view=await player(id);
    else if (kind==='teams') view=id?await team(id):await teams();
    else if (kind==='compare') view=await compare();
    else view=methodology();
    if (sequence!==renderSequence) return;
    main.innerHTML=view;
    const title=main.querySelector('h1')?.textContent;
    document.title=kind ? title+' | MLB Surplus Value' : t('Overview')+' | MLB Surplus Value';
    if (draft) {
      for (const field of main.querySelectorAll('.unified-filters input,.unified-filters select')) {
        if (field.type==='checkbox') field.checked=draft.has(field.name);
        else if (draft.has(field.name)) field.value=draft.get(field.name);
      }
    }
    for (const details of openDetails) {
      const replacement=main.querySelector(`[data-player-details="${details.dataset.playerDetails}"]`);
      if (replacement) replacement.open=true;
    }
    for (const button of expanded) {
      main.querySelector(`[data-expand="${button.dataset.expand}"]`)?.click();
    }
    for (const pin of main.querySelectorAll('[data-pin]')) {
      const pinned=selected.includes(pin.dataset.pin);
      pin.setAttribute('aria-pressed',String(pinned));
      if (pin.classList.contains('icon-button')) pin.innerHTML=icon(pinned?'check':'plus');
      else if (kind!=='compare') pin.textContent=t(pinned?'Added to compare':'Compare player');
    }
    const add=main.querySelector('[data-compare-add]');
    if (add) add.onclick=()=>searchDialog(id=>{
      if (!selected.includes(id)&&selected.length<4) setCompare([...selected,id]);
      void render();
    });
    const clear=main.querySelector('[data-compare-clear]');
    if (clear) clear.onclick=()=>{setCompare([]); void render();};
  }
  updateCompare=pathname==='/compare'?()=>void render():()=>{
    for (const pin of main.querySelectorAll('[data-pin]')) {
      const yes=selected.includes(pin.dataset.pin);
      pin.setAttribute('aria-pressed',String(yes));
      if (pin.classList.contains('icon-button')) pin.innerHTML=icon(yes?'check':'plus');
      else pin.textContent=t(yes?'Added to compare':'Compare player');
    }
  };
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-language]');
    if (!button || !setLanguage(button.dataset.language)) return;
    const searchInput=dialog.open ? dialog.querySelector('input').value : null;
    const activeDialog=button.closest('dialog');
    localizeDocument();
    shell(meta, deployment);
    if (searchInput!==null) searchDialog(selectSearchPlayer,searchInput);
    void render({keepView:true}).then(()=>{
      (activeDialog ?? document.querySelector('#topbar'))
        .querySelector(`[data-language="${button.dataset.language}"]`)?.focus();
    }).catch(showError);
  });
  await render();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
})().catch(showError).finally(()=>main.setAttribute('aria-busy','false'));

function showError(error) {
  main.innerHTML='<div class="empty" role="alert"><h1>'+t('Unable to load this view')+'</h1><p>'+esc(t(error.message))+'</p>'+action('/','Open overview')+'</div>';
}
