// Regression tests. Only the in-memory server is reachable from browser pages.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { startServer } from '../tools/dev-server.mjs';

const browser = await chromium.launch();
const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
const names = ['Ranger Dave','River Stone','Sky Carter','Reed Winter','Autumn Leaf'];
function crew(n=2){
  const people = names.slice(0,n).map((name,i)=>({name,id:'p_'+(i+1),color:['#E63946','#118AB2','#E63946','#F8961E','#9B5DE5'][i]}));
  return {people,picks:{p_1:['F-a1'],p_2:['F-a2']}};
}
async function until(check){
  for(let i=0;i<100;i++){ if(await check())return; await wait(50); }
  assert.fail('Timed out waiting for expected state');
}
let passed=0, failed=0;
async function test(app,name,fn){
  const server = await startServer({app,data:crew()});
  const contexts=[],errors=[];
  async function open(me='p_1',w=390){
    const ctx=await browser.newContext({viewport:{width:w, height:844},isMobile:true,hasTouch:true});
    contexts.push(ctx);
    await ctx.route(u=>u.origin!==new URL(server.url).origin,r=>r.abort());
    if(me) await ctx.addInitScript(id=>localStorage.setItem('fbh-my-id',id),me);
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.goto(server.url);
    await p.waitForSelector('.day-tabs');
    if(!server.state.failReads && !server.state.omitTag) await p.waitForFunction(()=>live && ready);
    return p;
  }
  try{
    await fn({server,open});
    assert.equal(server.state.rejected,0,'no unconditional writes');
    assert.deepEqual(errors,[]);
    passed++; console.log('ok   ['+app+'] '+name);
  }catch(e){
    failed++;console.error('FAIL ['+app+'] '+name+'\n'+e.stack);
  }finally{
    for(const ctx of contexts) await ctx.close();
    server.close();
  }
}

for(const app of ['.','template']){
  for(const fault of ['failReads','omitTag']) await test(app,fault+' blocks edits until recovery',async({server,open})=>{
    server.state[fault]=true;
    const p=await open(null);
    await p.tap('.add-person-btn');
    await p.fill('#new-person-name','New Person');
    assert.ok(await p.isDisabled('.add-form .save-mini'));
    await p.press('#new-person-name','Enter');
    assert.equal(server.state.writes.length,0);
    server.state[fault]=false;
    await p.evaluate(()=>retryNow());
    await p.waitForFunction(()=>ready);
    await p.tap('.add-form .save-mini');
    await until(()=>server.state.data.people.length===3);
    assert.equal(server.state.data.people[2].name,'New Person');
    assert.deepEqual(server.state.data.picks,crew().picks);
  });
  for(const second of ['p_1','p_2']) await test(app,'concurrent saves, second device edits '+second,async({server,open})=>{
    const a=await open(), b=await open(second);
    let release;
    const gate=new Promise(resolve=>{release=resolve;});
    let arrived=0;
    for(const page of [a,b]) await page.route('**/fake-firebase/**',async r=>{
      if(r.request().method()==='PUT'){
        if(++arrived===2) release();
        await Promise.race([gate,wait(3000)]);
      }
      await r.continue();
    });
    await Promise.all([a.tap('#act-F-b1'),b.tap('#act-F-b2')]);
    await until(()=>server.state.data.picks.p_1.includes('F-b1') && server.state.data.picks[second].includes('F-b2'));
    assert.ok(server.state.conflicts>=1);
    assert.ok(server.state.data.picks.p_1.includes('F-a1') && server.state.data.picks.p_2.includes('F-a2'));
  });
  await test(app,'queued changes survive outages without replacing a newer pick',async({server,open})=>{
    const p=await open();
    server.state.failWrites=true;
    await p.tap('#act-F-b3');
    await p.waitForFunction(()=>issue.includes('waiting'));
    const other=crew();
    other.picks.p_2.push('F-c5');
    server.setData(other);
    await p.waitForFunction(()=>picks.p_2.includes('F-c5'));
    await p.tap('#act-F-b4');
    assert.ok(await p.locator('#act-F-b3.mine').count());
    server.state.failWrites=false;
    await p.evaluate(()=>retryNow());
    await p.waitForFunction(()=>pending.length===0);
    const d=server.state.data;
    assert.deepEqual(d.picks,{p_1:['F-a1','F-b3','F-b4'],p_2:['F-a2','F-c5']});
  });
  await test(app,'quick taps are serialized and the final choice wins',async({server,open})=>{
    const p=await open();
    await p.evaluate(()=>{toggleWant('F-b1');toggleWant('F-b2');toggleWant('F-b1');toggleWant('F-b3');});
    await p.waitForFunction(()=>pending.length===0);
    assert.deepEqual(server.state.data.picks.p_1,['F-a1','F-b2','F-b3']);
    assert.equal(server.state.conflicts,0);
  });
  await test(app,'a retry never reverts a newer rename by another device',async({server,open})=>{
    const p=await open();
    server.state.failWrites=true;
    await p.evaluate(()=>openPersonSettings('p_1'));
    await p.fill('#edit-person-name','Old draft');
    await p.tap('.modal .save-mini');
    await p.waitForFunction(()=>issue.includes('waiting'));
    const other=crew(); other.people[0].name='Newer edit';
    server.setData(other);
    server.state.failWrites=false;
    await p.evaluate(()=>retryNow());
    await p.waitForFunction(()=>pending.length===0 && editConflict);
    assert.equal(server.state.writes.length,0);
    assert.equal(server.state.data.people[0].name,'Newer edit');
  });
  await test(app,'lost PUT response cannot double-toggle a pick',async({server,open})=>{
    const p=await open();
    let lose=true;
    await p.route('**/fake-firebase/**',async r=>{
      if(r.request().method()==='PUT' && lose){
        lose=false;
        await r.fetch(); await r.abort(); return;
      }
      await r.continue();
    });
    await p.tap('#act-F-b3');
    await p.waitForFunction(()=>issue.includes('waiting'));
    await p.evaluate(()=>retryNow());
    await p.waitForFunction(()=>pending.length===0);
    assert.equal(server.state.writes.length,1);
    assert.deepEqual(server.state.data.picks.p_1,['F-a1','F-b3']);
  });
  await test(app,'joining during a remote edit preserves both the edit and first pick',async({server,open})=>{
    const p=await open(null);
    await p.tap('#act-F-b1');
    await p.fill('#new-person-name','New Person');
    const other=crew(); other.picks.p_1.push('F-c4');server.setData(other);
    await p.waitForFunction(()=>picks.p_1.includes('F-c4'));
    await p.tap('.add-form .save-mini');
    await until(()=>server.state.data.people.length===3);
    const d=server.state.data;
    assert.deepEqual(d.picks[d.people.at(-1).id],['F-b1']);
    assert.deepEqual(d.picks.p_1,['F-a1','F-c4']);
  });
  await test(app,'remote removal clears identity and drops stale queued picks',async({server,open})=>{
    const p=await open();
    server.state.failWrites=true;
    await p.tap('#act-F-b3');
    await p.waitForFunction(()=>issue.includes('waiting'));
    const other={people:[crew().people[1]],picks:{p_2:['F-a2']}};
    server.setData(other);
    await p.waitForFunction(()=>myId===null && localStorage.getItem('fbh-my-id')===null);
    server.state.failWrites=false;
    await p.evaluate(()=>retryNow());
    await p.waitForFunction(()=>pending.length===0);
    assert.equal(server.state.writes.length,0);
    assert.deepEqual(server.state.data,other);
    await p.tap('#act-F-b4');
    assert.ok(await p.isVisible('.add-form'));
  });
  await test(app,'search and rename keep focus, text and caret through stream and swatch changes',async({server,open})=>{
    const p=await open();
    await p.tap('#search-fab'); await p.fill('#search-input','rufus');
    await p.evaluate(()=>document.activeElement.setSelectionRange(1,3));
    const other=crew(); other.picks.p_1.push('F-c5'); server.setData(other);
    await p.waitForFunction(()=>picks.p_1.includes('F-c5'));
    assert.deepEqual(await p.evaluate(()=>[document.activeElement.id,document.activeElement.selectionStart,document.activeElement.selectionEnd]),['search-input',1,3]);
    assert.match(await p.innerText('.search-result'),/RÜFÜS DU SOL/);
    await p.evaluate(()=>{closeSearch();openPersonSettings('p_1');});
    await p.fill('#edit-person-name','Draft New');
    server.setData(crew());
    await p.waitForFunction(()=>!picks.p_1.includes('F-c5'));
    assert.equal(await p.evaluate(()=>document.activeElement.id),'edit-person-name');
    await p.locator('.modal .swatch').nth(3).tap();
    await p.waitForFunction(()=>pending.length===0);
    assert.equal(await p.inputValue('#edit-person-name'),'Draft New');
    await p.tap('.modal .save-mini');
    await until(()=>server.state.data.people[0].name==='Draft New');
    assert.equal(server.state.data.people[0].color,'#F8961E');
  });
  await test(app,'stage scroll and map pan survive taps and remote activity',async({server,open})=>{
    const p=await open();
    await p.locator('#act-F-f11').evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
    const x=()=>p.locator('.grid-outer').evaluate(e=>e.scrollLeft);
    const before=await x(); assert.ok(before>0);
    await p.tap('#act-F-f11');
    await p.waitForFunction(()=>pending.length===0);
    assert.equal(await x(),before);
    server.setData(crew());
    await p.waitForFunction(()=>!picks.p_1.includes('F-f11'));
    assert.equal(await x(),before);
    await p.tap('img[onclick="openMapModal()"]');
    for(let i=0;i<4;i++) await p.tap('[onclick="zoomMapIn()"]');
    const pan=await p.locator('.map-modal').evaluate(e=>{e.scrollLeft=e.scrollWidth;return e.scrollLeft;});
    const other=crew();other.picks.p_1.push('F-c5');server.setData(other);
    await p.waitForFunction(()=>picks.p_1.includes('F-c5'));
    assert.ok(pan>0);assert.equal(await p.locator('.map-modal').evaluate(e=>e.scrollLeft),pan);
  });
  await test(app,'five crew names are visible, four stages fit and all card tap areas are separate at five widths',async({server,open})=>{
    server.setData(crew(5));
    const p=await open();
    for(const width of [360,375,390,414,430]){
      await p.setViewportSize({width,height:844});
      for(const day of ['Friday','Saturday','Sunday']){
        const result=await p.evaluate(day=>{
          setDay(day);
          const c=document.querySelector('.chip-row');
          const g=document.querySelector('.grid-outer');
          const overlaps=[...document.querySelectorAll('.act')].filter(el=>el.nextElementSibling &&
            el.getBoundingClientRect().bottom>el.nextElementSibling.getBoundingClientRect().top);
          return [c.scrollHeight<=c.clientHeight,document.documentElement.scrollWidth<=innerWidth,
            document.querySelectorAll('.stage-col')[3].getBoundingClientRect().right<=g.getBoundingClientRect().right-3,
            overlaps.map(x=>x.id)];
        },day);
        assert.deepEqual(result,[true,true,true,[]],day+' '+width);
      }
    }
    await p.locator('#act-U-f3').evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
    const r=await p.locator('#act-U-f3').boundingBox();
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    await until(()=>server.state.data.picks.p_1.includes('U-f3'));
    assert.ok(!server.state.data.picks.p_1.includes('U-f4'));
  });
  await test(app,'lineup corrections, search aliases and simultaneous filters',async({open})=>{
    const p=await open();
    const ids=await p.evaluate(()=>['yosuke','yousuke','laszewo','1-800','marlon funaki','hyperbeam','ben bohmer'].map(q=>searchActs(q).map(r=>r.act.id)));
    assert.deepEqual(ids,[['F-e6'],['F-e6'],['A-b3','A-g5'],['A-e2'],['U-c7','U-g4'],['F-d7'],['A-e5']]);
    assert.equal(await p.evaluate(()=>searchActs('hyperbeam')[0].stageName),'SOMA');
    await p.getByText('My picks only').tap();
    await p.getByText('Rap',{exact:true}).tap();
    assert.equal(await p.locator('.act:not(.dimmed)').count(),0);
    await p.tap('#search-fab');await p.fill('#search-input','The Strokes');await p.tap('.search-result');
    assert.ok(await p.locator('#act-A-a7.search-hit:not(.dimmed)').count());
  });
}
await browser.close();
console.log(passed+' regression checks passed, '+failed+' failed');
if(failed)process.exitCode=1;
