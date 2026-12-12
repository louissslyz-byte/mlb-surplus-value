import {
  api, chips, detailsTrigger, esc, heading, identity, money, selectOptions, sourceLabels, teamMark, value,
} from './unified-components.js?v=i18n-v1';
import {languageSwitch, t} from './i18n.js?v=i18n-v1';

const kinds = [['CONTRACT','Contract'],['CONTROL','Control'],['PROSPECT','Prospect'],['CASH','Cash']];

function cashCents(input) {
  const match = /^\s*(\d{0,6})(?:\.(\d{1,8}))?\s*$/.exec(input);
  if (!match || !(match[1] || match[2])) return null;
  return Number(match[1]||0)*100000000+Number((match[2]||'').padEnd(8,'0'));
}

export function mountTrade(root,teams) {
  const team = new Map(teams.map(p=>[p.id,p]));
  let clubs = [null,null], assets = [], exact = false, result = null, calculation = 0;
  const aside = document.createElement('dialog');
  aside.className='search-dialog trade-dialog';
  aside.id='unified-trade-dialog';
  aside.setAttribute('aria-labelledby','unified-transfer-title');
  document.body.append(aside);
  let activeTransfer;
  let tradeError = '';
  aside.addEventListener('close',()=>{ if (!aside.open) activeTransfer=undefined; });
  const teamName = id=>team.get(id)?.name ?? 'Choose a club';
  const options = selected=>selectOptions([['',t('Choose a club')],...teams.filter(t=>t.id===selected||!clubs.includes(t.id)).map(t=>[t.id,t.name])],selected??'');
  const valid = ()=>clubs.every(Boolean) && new Set(clubs).size===clubs.length;
  const cents = v=>money(v,{exact});

  function assetRow(asset,index) {
    if (asset.kind==='cash') {
      return `<li class="trade-asset"><div><strong>${t('Cash')}</strong><small>${esc(t('From {name}',{name:teamName(asset.from)}))}</small></div>
        <strong>${cents(asset.cents)}</strong><button class="icon-button" data-remove="${index}" aria-label="${t('Remove cash')}">×</button></li>`;
    }
    const p = asset.player;
    return `<li class="trade-asset"><div>${identity(p)}<small>${esc(t('From {name}',{name:teamName(asset.from)}))}</small>${chips(p)}</div>
      <strong>${p.sv_cents===null?t('SV unavailable'):value(p.sv_cents,exact)}</strong>
      <button class="icon-button" data-remove="${index}" aria-label="${esc(t('Remove {name}',{name:p.name}))}">×</button>
      ${detailsTrigger(p.mlbam,p.source==='PROSPECT'?'Details':'Annual')}</li>`;
  }

  function clubCard(id,index) {
    const club=team.get(id);
    const box=club&&result?.clubs.find(r=>r.team_id===id);
    const incoming=assets.flatMap((asset,i)=>asset.to===id&&id?[assetRow(asset,i)]:[]);
    const flows=box?kinds.map(([key,label])=>{
      const received=box.incoming[key]??0,sent=box.outgoing[key]??0;
      return key==='CASH'||key in box.incoming||key in box.outgoing ?
        '<div class="trade-flow"><span>'+t(label)+'</span><span>'+cents(received)+'</span><span>'+cents(sent)+'</span></div>' : '';
    }).join(''):'';
    return `<section class="panel trade-club" aria-label="${esc(club?.name??t('Team {n} worksheet',{n:index+1}))}">
      <label class="unified-field">${t('Team {n}',{n:index+1})}<select data-team="${index}">${options(id)}</select></label>
      ${club?`<div class="trade-club-head">${teamMark(club.id,club.abbreviation)}<h2>${esc(club.name)}</h2></div>`:''}
      <div class="trade-add"><button class="button secondary" data-add-player="${id??''}"${!valid()||assets.length>=40?' disabled':''}>${t('Add player')}</button>
        <button class="button secondary" data-add-cash="${id??''}"${!valid()||assets.length>=40?' disabled':''}>${t('Add cash')}</button></div>
      ${incoming.length?'<ul class="trade-asset-list" aria-label="'+t('Incoming assets')+'">'+incoming.join('')+'</ul>':'<p class="quiet">'+t('No incoming assets.')+'</p>'}
      ${box?`<div class="trade-value-panel" data-trade-result="${id}"><div class="trade-net"><span>${t('Net SV')}</span>
          <strong data-net="${id}">${box.net_cents===null?t('Incomplete'):value(box.net_cents,exact)}</strong></div>
        <div class="trade-flow flow-header"><span>${t('Basis')}</span><span>${t('Received')}</span><span>${t('Sent')}</span></div>${flows}
        <div class="trade-flow"><strong>${t('Known subtotal')}</strong><span>${cents(box.received_cents)}</span><span>${cents(box.sent_cents)}</span></div>
        ${box.net_cents===null?`<small>${t('{incoming} incoming · {outgoing} outgoing with unavailable SV',{incoming:box.missing_in,outgoing:box.missing_out})}</small>`:''}</div>`:''}</section>`;
  }

  function render(focusSelector=null) {
    root.innerHTML=heading(t('Trade Simulator'),t('Build a two- or three-club worksheet with Unified SV and cash.'))+
      `<div class="trade-toolbar"><div class="segmented" aria-label="${t('Number of clubs')}">
        ${[2,3].map(n=>`<button class="button secondary" data-club-count="${n}" aria-pressed="${n===clubs.length}">${t('{n} teams',{n})}</button>`).join('')}
        </div><button class="button secondary" data-exact aria-pressed="${exact}">${t('Exact USD')}</button>
        <button class="button secondary" data-clear>${t('Reset trade')}</button>
      </div><div class="unified-trade-grid trade-${clubs.length}">${clubs.map(clubCard).join('')}</div>
      ${result?'<div class="panel trade-summary" aria-live="polite"><span>'+t('Net across clubs')+'</span>'+
      '<strong data-trade-total>'+(result.complete?money(result.net_sum_cents,{exact:true}):t('Incomplete'))+'</strong></div>':''}
      <p class="trade-note">${t('Amounts reflect current snapshot obligations. Contract, control and prospect terms remain visible on each asset.')}</p>
      <p class="trade-note trade-admission">${t('Unsigned free agents cannot be added to a trade.')}</p>
      <p data-trade-error role="alert" class="trade-error">${esc(t(tradeError))}</p>`;
    if (focusSelector) root.querySelector(focusSelector)?.focus();
  }

  async function refresh(focusSelector=null) {
    const run=++calculation;
    tradeError='';
    if (!valid()) {result=null; render(focusSelector); return;}
    try {
      const clean=assets.map(({player,...asset})=>asset);
      const resolved=await api('/trades',{},{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({clubs,assets:clean})
      });
      if (run!==calculation) return;
      result=resolved;
      render(focusSelector);
    } catch (error) {
      if (run===calculation) {
        tradeError=error.message;
        root.querySelector('[data-trade-error]').textContent=t(tradeError);
      }
    }
  }

  function transfer(to,kind,draft={}) {
    activeTransfer={to,kind};
    const sending=clubs.filter(id=>id!==to);
    aside.innerHTML=`<div class="dialog-heading"><h2 id="unified-transfer-title">${t(kind==='player'?'Add player':'Add cash')}</h2>${languageSwitch()}
      <button class="icon-button" data-close aria-label="${t('Close transfer')}">×</button></div>
      <p class="quiet">${t('Receiving club')} · ${esc(teamName(to))}</p>
      <label class="unified-field">${t('Sending club')}<select name="sender" aria-label="${t('Sending club')}">${selectOptions(sending.map(id=>[id,teamName(id)]),draft.from??sending[0])}</select></label>
      ${kind==='player'?'<label class="unified-field">'+t('Player')+'<input type="search" placeholder="'+t('Name or MLBAM')+'" autocomplete="off"></label>'+
        '<div class="search-results" aria-live="polite"></div>':
        '<form data-cash-form><label class="unified-field">'+t('Cash amount ($M)')+'<input name="cash" inputmode="decimal" placeholder="1.25" required></label>'+
        '<button class="button primary" type="submit">'+t('Add transfer')+'</button></form>'}
      <p data-transfer-error class="trade-error" role="alert"></p>`;
    aside.querySelector('[data-close]').onclick=()=>aside.close();
    const sender=aside.querySelector('[name=sender]');
    const field=aside.querySelector('input');
    field.value=draft.input??'';
    if (!aside.open) aside.showModal();
    field.focus();
    if (draft.invalidCash) showInvalidCash();
    function showInvalidCash() {
      activeTransfer.invalidCash=true;
      aside.querySelector('[data-transfer-error]').textContent=t('Enter a positive amount in millions, up to 8 decimal places.');
    }
    if (kind==='cash') {
      aside.querySelector('form').onsubmit=event=>{
        event.preventDefault();
        const amount=cashCents(field.value);
        if (!(amount>0&&amount<=1_000_000_000_000)) {
          showInvalidCash();
          return;
        }
        assets.push({kind:'cash',from:Number(sender.value),to,cents:amount});
        aside.close();
        void refresh();
      };
      return;
    }
    const list=aside.querySelector('.search-results');
    let request=0,timer,current=[];
    function search() {
      const run=++request,q=field.value.trim(),from=Number(sender.value);
      clearTimeout(timer);
      timer=setTimeout(async()=>{
        try {
          const data=await api('/players',{mode:'trade',team:from,q,limit:12});
          if (run!==request||!aside.open||!list.isConnected) return;
          current=data.items;
          list.innerHTML=current.length?current.map((p,index)=>{
            const already=assets.some(a=>a.mlbam===p.mlbam);
            return `<button type="button" class="search-option" ${already?'disabled':''} data-pick="${index}">
              <span>${esc(p.name)} <small>${esc(p.position??'')}</small></span>
              <span>${p.sv_cents===null?t('SV unavailable'):value(p.sv_cents)} ${t(sourceLabels[p.source])}</span></button>`;
          }).join(''):'<p>'+t('No matching players for this club.')+'</p>';
        } catch(error) {
          if (run===request) list.textContent=t(error.message);
        }
      },130);
    }
    sender.onchange=()=>{current=[]; list.replaceChildren(); search();};
    field.oninput=search;
    list.onclick=event=>{
      const pick=event.target.closest('[data-pick]');
      const p=pick&&current[Number(pick.dataset.pick)];
      if (!p || assets.some(a=>a.mlbam===p.mlbam) || p.team_id!==Number(sender.value)) return;
      assets.push({kind:'player',from:p.team_id,to,mlbam:p.mlbam,player:p});
      aside.close();
      void refresh();
    };
    search();
  }

  root.addEventListener('change',event=>{
    if (!event.target.matches('[data-team]')) return;
    const i=Number(event.target.dataset.team);
    const old=clubs[i];
    clubs[i]=Number(event.target.value)||null;
    assets=assets.filter(asset=>asset.from!==old&&asset.to!==old);
    void refresh(`[data-team="${i}"]`);
  });
  root.addEventListener('click',event=>{
    const btn=event.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-exact')) {exact=!exact; render('[data-exact]');}
    else if (btn.hasAttribute('data-clear')) {clubs=[null,null];assets=[];void refresh('[data-clear]');}
    else if ('clubCount' in btn.dataset) {
      const count=Number(btn.dataset.clubCount);
      if (count===clubs.length) return;
      clubs=count===3?[...clubs,null]:clubs.slice(0,2);
      assets=assets.filter(a=>clubs.includes(a.from)&&clubs.includes(a.to));
      void refresh(`[data-club-count="${count}"]`);
    } else if ('addPlayer' in btn.dataset) transfer(Number(btn.dataset.addPlayer),'player');
    else if ('addCash' in btn.dataset) transfer(Number(btn.dataset.addCash),'cash');
    else if ('remove' in btn.dataset) {assets.splice(Number(btn.dataset.remove),1);void refresh();}
  });
  render();

  return () => {
    render();
    if (aside.open && activeTransfer) {
      transfer(activeTransfer.to,activeTransfer.kind,{
        from: aside.querySelector('[name=sender]').value,
        input: aside.querySelector('input').value,
        invalidCash: activeTransfer.invalidCash,
      });
    }
  };
}
