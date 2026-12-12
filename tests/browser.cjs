const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require(process.env.M18_PLAYWRIGHT ?? path.join(os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

const base = process.env.STATIC_URL || 'http://127.0.0.1:8791';
const out = process.env.STATIC_SCREENSHOTS || os.tmpdir();
const release = 'M18_P21_LOCKOUT_SNAPSHOT_20261202_V7';
const exact = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const amount = (n) => (n < 0 ? '−' : n > 0 ? '+' : '') + exact.format(Math.abs(n)/100);
const region = (page,name) => page.getByRole('region',{name,exact:true});
const net = (page,id) => page.locator(`[data-net="${id}"]`);
const sd="San Diego Padres", nym="New York Mets";

async function open(page,route,title) {
  assert.equal((await page.goto(base+route)).status(),200,route);
  await page.getByRole('heading',{name:title,level:1,exact:true}).waitFor();
  await page.locator('main[aria-busy=false]').waitFor();
}
async function data(page,route) {
  if (route === '/api/deployment') {
    const response=await page.request.get(base+'/data/deployment.json');
    assert.equal(response.status(),200);
    return response.json();
  }
  return page.evaluate(async path => {
    const {api}=await import('/assets/snapshot-api.js');
    return api(path);
  },route.replace('/api/unified',''));
}
async function photo(page, locator, label, width) {
  await locator.scrollIntoViewIfNeeded();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),label);
  await page.screenshot({path:path.join(out,label+'-'+width+'.png'),animations:'disabled'});
}
async function assertPrimary(table) {
  const headers=await table.locator(':scope > thead th').allTextContents();
  assert.equal(headers.filter(x=>x==='SV').length,1);
  assert.equal(headers.filter(x=>/Annual/i.test(x)).length,0);
  assert(await table.locator(':scope > tbody > tr:first-child .primary-sv').evaluate(el => {
    const row=el.getBoundingClientRect(), panel=el.closest('.unified-list').getBoundingClientRect();
    return row.right<=panel.right && row.left>=panel.left && row.width>=66;
  }), 'primary SV fits the list card');
}
async function detail(page,mid,label) {
  const row=page.locator(`[data-player-row="${mid}"]`);
  await row.getByRole('button',{name:new RegExp('^(Annual|Details) for '+label)}).click();
  return page.locator(`#expanded-${mid}`);
}
async function tradeTeams(page,ids) {
  await open(page,'/trade','Trade Simulator');
  if (ids.length===3) await page.getByRole('button',{name:'3 teams',exact:true}).click();
  for (const [i,id] of ids.entries()) await page.getByRole('combobox',{name:'Team '+(i+1),exact:true}).selectOption(String(id));
  await page.getByRole('button',{name:'Exact USD',exact:true}).click();
  assert.equal(await page.getByRole('combobox',{name:/valuation|year/i}).count(),0);
}
async function add(page,to,from,mid,name) {
  await region(page,to).getByRole('button',{name:'Add player',exact:true}).click();
  const d=page.getByRole('dialog');
  await d.getByLabel('Sending club',{exact:true}).selectOption(String(from));
  await d.getByRole('searchbox').fill(mid);
  await d.getByRole('button',{name:new RegExp(name)}).click();
  await d.waitFor({state:'hidden'});
}
async function cash(page,to,from,cents) {
  await region(page,to).getByRole('button',{name:'Add cash',exact:true}).click();
  const d=page.getByRole('dialog');
  await d.getByLabel('Sending club',{exact:true}).selectOption(String(from));
  await d.getByLabel('Cash amount ($M)',{exact:true}).fill(cents);
  await d.getByRole('button',{name:'Add transfer',exact:true}).click();
  await d.waitFor({state:'hidden'});
}
async function assertNets(page,values) {
  for (const [team,value] of values) await net(page,team).getByText(amount(value),{exact:true}).waitFor();
  assert.equal(values.reduce((sum,[_,value])=>sum+value,0),0);
  await page.locator('[data-trade-total]').getByText('$0.00',{exact:true}).waitFor();
  return Object.fromEntries(values);
}

async function profile(page, mid, name, sv, end, width, label) {
  await open(page,'/players/'+mid,name);
  await page.locator('.profile-value').getByText(sv,{exact:true}).waitFor();
  await page.getByText('Annual SV & Cash Breakdown',{exact:true}).click();
  const pane=page.locator('details.profile-expansion');
  const annual=region(pane,'Annual SV by service year');
  await annual.getByText(String(end),{exact:true}).waitFor();
  if (width===390) {
    const basis=annual.getByRole('columnheader',{name:'Basis',exact:true});
    assert(await basis.evaluate(cell=>cell.getBoundingClientRect().width >=
      9*Number.parseFloat(getComputedStyle(document.documentElement).fontSize)-1),
      'Basis must retain its nine-rem minimum on mobile');
  }
  const expected=Array.from({length:end-2026},(_,index)=>String(2027+index));
  assert.deepEqual(await annual.locator('tbody tr td:first-child').allTextContents(),expected);
  await photo(page,pane,label,width);
  return pane;
}

async function run(page,width) {
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
  const appRequests=[];
  page.on('request',request=> {
    if (new URL(request.url()).pathname.startsWith('/api/')) appRequests.push(request.url());
  });
  await open(page,'/','MLB Surplus Value');
  const deployment=await data(page,'/api/deployment');
  assert.equal(deployment.release_id,release);
  assert.equal(deployment.role,'public');
  assert.equal(deployment.snapshot_date,'2026-12-02');
  assert.equal(deployment.valuation_date,'2026-12-02');
  assert.equal((await page.request.get(base+'/api/unified/meta')).status(),404);
  const coverage=await data(page,'/api/unified/meta');
  assert.equal(coverage.priced,1291);
  assert.deepEqual(coverage.counts,{CONTRACT:275,CONTROL:316,PROSPECT:700,UNAVAILABLE:10367});
  await open(page,'/','MLB Surplus Value');
  await page.getByRole('region',{name:'Unified SV coverage'}).getByText(coverage.priced.toLocaleString('en-US'),{exact:true}).waitFor();
  await page.locator('#footer').getByText(new RegExp(release)).waitFor();
  if (width===390) await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.locator('.rail-end').getByText(/^Public snapshot/).waitFor();
  await page.locator('#topbar').getByText('Public snapshot',{exact:true}).waitFor();
  await page.screenshot({path:path.join(out,'public-role-'+width+'.png'),animations:'disabled'});
  if (width===390) await page.getByRole('button',{name:'Toggle navigation'}).click();

  const samples=[
    ['595345','Steven Okert',2027,'okert',/two \$250,000 bonus installments/i,'CONTRACT'],
    ['650644','Aaron Civale',2027,'civale',/payment-date proxy/i,'CONTRACT'],
    ['663886','Tyler Stephenson',2028,'stephenson',/first player decision/i,'CONTRACT'],
    ['677588','José Tena',2030,'tena',/Dec. 2 Atlanta 40-man roster/i,'CONTROL'],
    ['681320','Nate Lavender',2031,'lavender',/full 2025 MLB injured-list season/i,'CONTROL'],
  ];
  const sampleAmounts={};
  const reference={'595345':-152265013,'650644':75124141,'663886':23727464,'677588':850780299,'681320':664945089};
  for (const [id,name,end,label,note,source] of samples) {
    const api=await data(page,'/api/unified/players/'+id);
    assert.equal(api.player.source,source);
    if (label==='tena') assert.equal(api.player.team_id,144);
    const cents=api.player.sv_cents;
    assert.equal(cents,reference[id]);
    sampleAmounts[id]=cents;
    const display=(cents<0?'−':cents>0?'+':'')+'$'+(Math.abs(cents)/1e8).toFixed(2)+'M';
    const pane=await profile(page,id,name,display,end,width,label);
    await pane.getByText(note).first().waitFor();
    if (width===390) {
      const explanation=pane.getByText(note).first();
      assert(await explanation.evaluate(x=>x.scrollWidth<=x.clientWidth+1),'policy text wraps on mobile');
    }
    if (label==='stephenson') await page.locator('.profile-value').getByText('Through opt-out',{exact:true}).waitFor();
  }
  for (const [id,name,note,label] of [
    ['669684','Chris Murphy',/minimum plus \$45,000/i,'murphy'],
    ['837227','Tatsuya Imai',/remaining balance and payment date/i,'imai'],
    ['673548','Seiya Suzuki',/deferred payment schedule is undisclosed/i,'suzuki'],
  ]) {
    await open(page,'/players/'+id,name);
    await page.locator('.profile-value').getByText('Unavailable',{exact:true}).first().waitFor();
    await page.getByText(note).first().waitFor();
    if(id==='673548'){
      await page.getByText('Annual SV & Cash Breakdown',{exact:true}).click();
      await page.getByText(/Low-conf WAR/).first().waitFor();
    }
    await photo(page,page.locator('.profile-value'),label,width);
    assert.equal((await data(page,'/api/unified/players/'+id)).player.sv_cents,null);
  }

  await open(page,'/methodology','Methodology');
  await page.getByRole('heading',{name:'V7 contract and service-time review',exact:true}).waitFor();
  const downloaded=page.waitForEvent('download');
  await page.getByRole('link',{name:'Annual values',exact:true}).click();
  assert(fs.readFileSync(await (await downloaded).path()).equals(fs.readFileSync(path.join(__dirname,'../public/downloads/guarantee-annual.csv'))));

  const min='Minnesota Twins',atl='Atlanta Braves',cashCents=125000003,king=-2665830079;
  const okert=sampleAmounts['595345'],tena=sampleAmounts['677588'];
  await tradeTeams(page,[142,144]);
  await add(page,atl,142,'595345','Steven Okert');
  await add(page,min,144,'677588','José Tena');
  await cash(page,atl,142,'1.25000003');
  const two=await assertNets(page,[[142,tena-okert-cashCents],[144,okert-tena+cashCents]]);
  await photo(page,page.locator('[data-trade-result="144"]'),'trade-two',width);

  await tradeTeams(page,[142,135,144]);
  await add(page,atl,142,'595345','Steven Okert');
  await add(page,sd,144,'677588','José Tena');
  await add(page,min,135,'650633','Michael King');
  await cash(page,atl,142,'1.25000003');
  const three=await assertNets(page,[[142,king-okert-cashCents],[135,tena-king],[144,okert-tena+cashCents]]);
  await photo(page,page.locator('[data-trade-result="135"]'),'trade-three',width);
  await add(page,min,135,'673548','Seiya Suzuki');
  await net(page,142).getByText('Incomplete',{exact:true}).waitFor();
  await net(page,135).getByText('Incomplete',{exact:true}).waitFor();
  await net(page,144).getByText(amount(okert-tena+cashCents),{exact:true}).waitFor();
  await photo(page,page.locator('[data-trade-result="142"]'),'trade-incomplete',width);
  await open(page,'/teams/144','Atlanta Braves');
  await page.getByRole('table',{name:'40-man roster'}).getByText('José Tena',{exact:true}).waitFor();
  assert.equal(await page.locator('main img[data-team-logo]').first().evaluate(img=>img.complete && img.naturalWidth>0),true);

  await open(page,'/rankings','Unified Rankings');
  await page.getByRole('navigation',{name:'Pagination'}).getByRole('link',{name:'Next'}).click();
  await page.waitForURL(/offset=40/);
  await page.getByRole('searchbox',{name:'Player'}).fill('Jose Tena');
  await page.getByRole('button',{name:'Apply',exact:true}).click();
  await page.getByRole('link',{name:'José Tena',exact:true}).waitFor();

  for (const [mid,name] of [
    ['650644','Aaron Civale'],['663886','Tyler Stephenson'],['677588','José Tena'],['595345','Steven Okert'],
  ]) {
    await open(page,'/players/'+mid,name);
    await page.getByRole('button',{name:'Compare player',exact:true}).click();
  }
  await open(page,'/compare','Compare');
  assert.equal(await page.locator('.compare-card').count(),4);
  assert.equal(await page.getByRole('button',{name:'Add player',exact:true}).isDisabled(),true);
  await photo(page,page.locator('.compare-card').first(),'compare-four',width);

  await tradeTeams(page,[142,144]);
  await region(page,'Atlanta Braves').getByRole('button',{name:'Add player',exact:true}).click();
  const dialog=page.getByRole('dialog');
  const agent=await page.evaluate(async()=>{
    const response=await fetch('/data/players-index.json');
    const {fields,players}=await response.json();
    return players.find(row=>row[fields.indexOf('admission')]==='FREE_AGENT')?.[fields.indexOf('mlbam')];
  });
  assert(agent);
  await dialog.getByRole('searchbox').fill(agent);
  await dialog.getByText('No matching players for this club.').waitFor();
  assert.equal(await dialog.locator('[data-pick]').count(),0);
  assert.deepEqual(appRequests,[]);
  assert.deepEqual(errors,[]);
  return {release,role:deployment.role,view:[width,page.viewportSize().height],two,three,
          exact_cash_cents:cashCents,unknown_affects_only_participants:true,health:true,verified_profiles:samples.length+3};
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({headless:true,
    executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    for (const [width,height] of [[1440,1000],[390,844]]) {
      const page=await browser.newPage({viewport:{width,height},isMobile:width===390,hasTouch:width===390,acceptDownloads:true});
      page.setDefaultTimeout(14000);
      try { console.log(`PASS ${width}x${height} `+JSON.stringify(await run(page,width))); }
      catch(error) {
        fs.writeFileSync(path.join(out,`failure-${width}.txt`),await page.locator('body').innerText());
        await page.screenshot({path:path.join(out,`failure-${width}.png`)});throw error;
      } finally {await page.close();}
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
