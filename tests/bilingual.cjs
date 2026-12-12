const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require(process.env.M18_PLAYWRIGHT ?? path.join(os.homedir(),
  '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'));

const base = process.env.STATIC_URL || 'http://127.0.0.1:8791';
const out = process.env.STATIC_SCREENSHOTS || os.tmpdir();
const downloads = new Map([
  ['合同覆盖表','guarantee-coverage.csv'],
  ['已签合同覆盖表','signed-contract-coverage.csv'],
  ['年度估值表','guarantee-annual.csv'],
  ['快照变动表','lockout-contract-diff.csv'],
  ['农场汇总表','lockout-farm-summary.csv'],
]);
const region = (page,name) => page.getByRole('region',{name,exact:true});
const net = (page,id) => page.locator(`[data-net="${id}"]`);
const language = (root,code) => root.locator(`[data-language="${code}"]`);
const top = page => page.locator('#topbar');
const min='Minnesota Twins', sd='San Diego Padres', atl='Atlanta Braves';

async function fits(page) {
  assert(await page.evaluate(()=>{
    const box=document.getElementById('topbar').getBoundingClientRect();
    const search=document.querySelector('#topbar .global-search').getBoundingClientRect();
    const languages=document.querySelector('#topbar .language-switch').getBoundingClientRect();
    return document.documentElement.scrollWidth<=innerWidth &&
      search.width>0 && languages.width>0 && search.right<=languages.left &&
      search.top>=box.top && languages.bottom<=box.bottom && languages.right<=innerWidth;
  }), 'page fits viewport and the search and language controls are separate');
}
async function open(page,route,title) {
  assert.equal((await page.goto(base+route)).status(),200,route);
  await page.getByRole('heading',{name:title,level:1,exact:true}).waitFor();
  await page.locator('main[aria-busy=false]').waitFor();
  await language(top(page),'en').waitFor();
  await language(top(page),'zh').waitFor();
  await fits(page);
}
async function screen(page,label,width) {
  await fits(page);
  await page.screenshot({path:path.join(out,`zh-${label}-${width}.png`),animations:'disabled'});
}
async function tradeTeams(page,ids) {
  await open(page,'/trade','交易模拟器');
  if(ids.length===3) await page.getByRole('button',{name:'3 队交易',exact:true}).click();
  for(const [index,id] of ids.entries()) await page.locator(`[data-team="${index}"]`).selectOption(String(id));
  await page.getByRole('button',{name:'显示精确美元金额'}).click();
}
async function add(page,receiver,sender,id,name) {
  await region(page,receiver).getByRole('button',{name:'添加球员',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('combobox',{name:'转出方'}).selectOption(String(sender));
  await dialog.getByRole('searchbox').fill(id);
  await dialog.getByRole('button',{name:new RegExp(name)}).click();
  await dialog.waitFor({state:'hidden'});
}
async function cash(page,receiver,sender,{switchInside=false}={}) {
  await region(page,receiver).getByRole('button',{name:'添加现金',exact:true}).click();
  const dialog=page.getByRole('dialog');
  await dialog.getByRole('combobox',{name:'转出方'}).selectOption(String(sender));
  await dialog.getByLabel('现金金额（百万美元，$M）',{exact:true}).fill('1.25000003');
  if(switchInside) {
    await language(dialog,'en').click();
    assert.equal(await dialog.getByRole('combobox',{name:'Sending club'}).inputValue(),String(sender));
    assert.equal(await dialog.getByLabel('Cash amount ($M)').inputValue(),'1.25000003');
    await language(dialog,'zh').click();
    assert.equal(await dialog.getByLabel('现金金额（百万美元，$M）').inputValue(),'1.25000003');
  }
  await dialog.getByRole('button',{name:'确认添加'}).click();
  await dialog.waitFor({state:'hidden'});
  await region(page,receiver).getByText('$1,250,000.03',{exact:true}).first().waitFor();
}
async function balances(page,values) {
  for(const [id,value] of values) await net(page,id).getByText(value,{exact:true}).waitFor();
  await page.locator('[data-trade-total]').getByText('$0.00',{exact:true}).waitFor();
}
async function run(page,width) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  await open(page,'/','MLB Surplus Value');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await language(top(page),'zh').click();
  await region(page,'统一 SV 覆盖').getByText('1,291',{exact:true}).waitFor();
  await top(page).getByText('公开快照',{exact:true}).waitFor();
  await page.locator('.hero-eye').getByText(/2026年12月2日 · 停摆快照/).waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  assert.equal(await page.title(),'总览 | MLB Surplus Value');
  await page.reload();
  await region(page,'统一 SV 覆盖').waitFor();
  await open(page,'/','MLB Surplus Value');
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  await screen(page,'overview',width);

  if(width===390) await top(page).getByRole('button',{name:'切换导航菜单'}).click();
  await page.locator('#primary-nav').getByRole('link',{name:'统一榜单'}).waitFor();
  if(width===390) await top(page).getByRole('button',{name:'切换导航菜单'}).click();
  await page.locator('#footer').getByText(/M18_P21_LOCKOUT_SNAPSHOT_20261202_V7 · 2026年12月2日 \(ET\)/).waitFor();

  await top(page).getByRole('button',{name:'搜索球员'}).click();
  const search=page.getByRole('dialog');
  await search.getByRole('searchbox').fill('José Tena');
  await search.getByRole('link',{name:/José Tena.*ATL/}).waitFor();
  await language(search,'en').click();
  assert.equal(await search.getByRole('searchbox',{name:'Player name or MLBAM'}).inputValue(),'José Tena');
  await language(search,'zh').click();
  await search.getByRole('link',{name:/José Tena.*ATL/}).waitFor();
  await search.getByRole('button',{name:'关闭搜索'}).click();

  await open(page,'/rankings?lang=en','Unified Rankings');
  await language(top(page),'zh').click();
  await page.getByRole('heading',{name:'统一榜单',exact:true}).waitFor();
  await page.getByRole('combobox',{name:'球队'}).getByRole('option',{name:'Boston Red Sox',exact:true}).count()
    .then(count=>assert.equal(count,1));
  await page.getByRole('combobox',{name:'位置'}).getByRole('option',{name:'SS',exact:true}).count()
    .then(count=>assert.equal(count,1));
  await page.getByRole('link',{name:'浏览暂无 SV 的球员'}).waitFor();
  await page.getByRole('link',{name:'下一页'}).waitFor();
  await screen(page,'rankings',width);
  await open(page,'/players?q=Suzuki','球员库');
  await page.getByRole('link',{name:'Seiya Suzuki',exact:true}).waitFor();

  await open(page,'/teams','球队与农场');
  assert.equal(await page.locator('.club-link').count(),30);
  await page.getByRole('heading',{name:'NL West',exact:true}).waitFor();
  await page.getByRole('heading',{name:'农场排名',exact:true}).waitFor();
  await open(page,'/teams/144',atl);
  await page.getByRole('table',{name:'40 人名单',exact:true}).getByText('José Tena',{exact:true}).waitFor();
  await page.getByRole('table',{name:'农场新秀',exact:true}).waitFor();
  await screen(page,'team',width);

  for(const [id,name,amount,note] of [
    ['650644','Aaron Civale','+$0.75M',/payment-date proxy/i],
    ['677588','José Tena','+$8.51M',/Dec. 2 Atlanta 40-man roster/i],
    ['673548','Seiya Suzuki','暂无估值',/deferred payment schedule is undisclosed/i],
  ]) {
    await open(page,'/players/'+id,name);
    await page.locator('.profile-value').getByText(amount,{exact:true}).first().waitFor();
    await page.getByText('年度 SV 与现金流明细',{exact:true}).click();
    await page.getByRole('region',{name:'按服务赛季列出的年度 SV'}).getByRole('columnheader',{name:'成本现值'}).waitFor();
    await page.getByText(note).first().waitFor();
    if(id!=='673548') await page.getByRole('button',{name:'加入对比',exact:true}).click();
    else await screen(page,'suzuki',width);
  }
  await open(page,'/compare','球员对比');
  assert.equal(await page.locator('.compare-card').count(),2);
  await language(top(page),'en').click();
  await page.getByRole('heading',{name:'Compare',exact:true}).waitFor();
  await page.getByRole('button',{name:'Remove Aaron Civale'}).waitFor();
  await language(top(page),'zh').click();
  await page.getByRole('button',{name:'移除 José Tena'}).waitFor();
  assert.equal(await page.locator('.compare-card').count(),2);
  await screen(page,'compare',width);

  await tradeTeams(page,[142,144]);
  await add(page,atl,142,'595345','Steven Okert');
  await add(page,min,144,'677588','José Tena');
  await cash(page,atl,142);
  await balances(page,[[142,'+$8,780,453.09'],[144,'−$8,780,453.09']]);
  await tradeTeams(page,[142,135,144]);
  await add(page,atl,142,'595345','Steven Okert');
  await add(page,sd,144,'677588','José Tena');
  await add(page,min,135,'650633','Michael King');
  await cash(page,atl,142,{switchInside:true});
  const three=[[142,'−$26,385,650.69'],[135,'+$35,166,103.78'],[144,'−$8,780,453.09']];
  await balances(page,three);
  const selections=await page.locator('.trade-club select').evaluateAll(nodes=>nodes.map(x=>x.value));
  await language(top(page),'en').click();
  await page.getByRole('heading',{name:'Trade Simulator',exact:true}).waitFor();
  await balances(page,three);
  assert.deepEqual(await page.locator('.trade-club select').evaluateAll(nodes=>nodes.map(x=>x.value)),selections);
  assert.equal(await page.locator('.trade-asset').count(),4);
  await language(top(page),'zh').click();
  await page.getByText('各队净额合计',{exact:true}).waitFor();
  await balances(page,three);
  await screen(page,'trade',width);
  await add(page,min,135,'673548','Seiya Suzuki');
  await net(page,142).getByText('估值不完整',{exact:true}).waitFor();
  await net(page,135).getByText('估值不完整',{exact:true}).waitFor();
  await net(page,144).getByText(three[2][1],{exact:true}).waitFor();
  assert.equal(await page.locator('[data-net]').getByText('估值不完整',{exact:true}).count(),2);

  await region(page,atl).getByRole('button',{name:'添加球员',exact:true}).click();
  const transfer=page.getByRole('dialog');
  const agent=await page.evaluate(async()=>{
    const {fields,players}=await (await fetch('/data/players-index.json')).json();
    return players.find(row=>row[fields.indexOf('admission')]==='FREE_AGENT')[fields.indexOf('mlbam')];
  });
  await transfer.getByRole('searchbox').fill(agent);
  await transfer.getByText('该球队没有匹配的可选球员。').waitFor();
  assert.equal(await transfer.locator('[data-pick]').count(),0);
  await transfer.getByRole('button',{name:'关闭转移窗口'}).click();
  await page.getByText('未签约 FA 无法加入交易。').waitFor();

  await open(page,'/methodology','方法说明');
  await page.getByRole('heading',{name:'V7 合同与服务时间核查',exact:true}).waitFor();
  for(const [label,file] of downloads) {
    const event=page.waitForEvent('download');
    await page.getByRole('link',{name:label,exact:true}).click();
    const download=await event;
    assert.equal(download.suggestedFilename(),file);
    assert(fs.readFileSync(await download.path()).equals(fs.readFileSync(path.join(__dirname,'../public/downloads',file))));
  }
  await screen(page,'methodology',width);
  await open(page,'/methodology?lang=en','Methodology');
  assert.equal(await page.locator('html').getAttribute('lang'),'en');
  await open(page,'/methodology?lang=zh','方法说明');
  assert.equal(await page.locator('html').getAttribute('lang'),'zh-CN');
  assert.deepEqual(errors,[]);
  return {layout:width,locale:['en','zh-CN'],teamCount:30,comparisonPlayers:2,exactCashCents:125000003,
    completeTradeNetCents:0,incompleteClubs:[142,135],downloads:downloads.size};
}
(async()=>{
  fs.mkdirSync(out,{recursive:true});
  const args=process.env.STATIC_PUBLIC_IP
    ? ['--no-proxy-server',`--host-resolver-rules=MAP ${new URL(base).hostname} ${process.env.STATIC_PUBLIC_IP}`] : [];
  const browser=await chromium.launch({headless:true,args,
    executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    for(const [width,height] of [[1440,1000],[390,844]]) {
      const page=await browser.newPage({viewport:{width,height},isMobile:width===390,hasTouch:width===390,acceptDownloads:true});
      page.setDefaultTimeout(14000);
      try { console.log(`PASS ${width}x${height} `+JSON.stringify(await run(page,width))); }
      catch(error) {
        fs.writeFileSync(path.join(out,`failure-${width}.txt`),await page.locator('body').innerText());
        await page.screenshot({path:path.join(out,`failure-${width}.png`)});
        throw error;
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
