// Run with npm run test:browser. The only permitted origin is the ephemeral
// server below. All profiles, invitations, and groups disappear at shutdown.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { start } from '../local.mjs';

const {url,close}=await start();
let browser;
const errors=[],unexpected=[],contexts=[];
let checked=0,failed=0;
const action=(root,name,value)=>root.locator('[data-do="'+name+'"]'+(value===undefined?'':'[data-v="'+value+'"]'));
const act=(p,id)=>p.locator('.timeline .act[data-id="'+id+'"]');
const sheet=p=>p.locator('#sheet');
const form=(p,name)=>sheet(p).locator('form[data-form="'+name+'"]');
const nav=(p,name)=>action(p.locator('#nav'),name);
const save=(p,name)=>form(p,name).locator('button:not([type="button"])').tap();
const dismiss=p=>action(sheet(p),'close').tap();
const done=p=>p.locator('#notice:empty').waitFor({state:'attached'});
const chosen=(p,id,on=true)=>p.locator('.act[data-id="'+id+'"][aria-pressed="'+on+'"]').waitFor({state:'attached'});
async function check(label,test){
  const errorCount=errors.length;
  try{
    await test();
    assert.deepEqual(errors.slice(errorCount),[]);
    console.log('ok    '+label);
    checked++;
  }catch(error){
    console.error('FAIL  '+label+'\n'+error.stack);
    failed++;
  }finally{
    await Promise.all(contexts.splice(0).map(c=>c.close()));
  }
}
async function phone(link=url,width=390){
  assert.equal(new URL(link).origin,url);
  const c=await browser.newContext({isMobile:true,hasTouch:true,viewport:{width,height:844},serviceWorkers:'block'});
  contexts.push(c);
  await c.route('**/*',r=>{
    if(new URL(r.request().url()).origin===url)return r.continue();
    unexpected.push(new URL(r.request().url()).origin);return r.abort();
  });
  const p=await c.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.goto(link);
  await act(p,'F-a1').waitFor({state:'attached'});
  await p.evaluate(()=>document.fonts.ready.then(()=>true));
  await done(p);
  return p;
}
async function register(p,name,invited=false){
  if(!invited)await p.locator('#account').tap();
  await action(sheet(p),'register').tap();
  await form(p,'register').locator('[name="name"]').fill(name);
  await save(p,'register');
  const code=await p.locator('#sheet.privateCode #copy').inputValue();
  assert.ok(/^([A-Z0-9]{4}-){6}[A-Z0-9]{4}$/.test(code),'expected seven-part private code');
  assert.equal(await p.evaluate(value=>JSON.stringify(localStorage).includes(value),code),false);
  assert.equal(await p.locator('#account').getAttribute('aria-label'),'Profile for '+name);
  await action(sheet(p),'afterLogin').tap();
  return code;
}
async function login(p,code){
  await p.locator('#account').tap();
  await action(sheet(p),'login').tap();
  await form(p,'login').locator('[name="code"]').fill(code);
  await save(p,'login');
  await p.locator('#sheet.groups').waitFor();
}
async function newGroup(p,name,kind='friends'){
  await action(sheet(p),'create').tap();
  await form(p,'create').locator('[name="name"]').fill(name);
  await form(p,'create').locator('select').selectOption(kind);
  await save(p,'create');
  await p.locator('#sheet.groups .room.current').filter({hasText:name}).waitFor();
  await p.locator('#crew .scope').filter({hasText:name}).waitFor();
}
async function switchTo(p,name){
  await nav(p,'groups').tap();
  await p.locator('#sheet .room').filter({hasText:name}).tap();
  await p.locator('#crew .scope').filter({hasText:name}).waitFor();
  await done(p);
}
async function changed(p){
  // Bring a phone back into the foreground, triggering the normal refresh path.
  const state=p.waitForResponse(r=>r.url().startsWith(url+'/api/state?'));
  await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
  await state;
}
async function pick(p,id,on=true){
  const saved=p.waitForResponse(r=>r.url()===url+'/api/pick'&&r.status()===200);
  await act(p,id).tap();
  await saved;
  await chosen(p,id,on);
  await done(p);
}
async function search(p,q){
  await action(p,'search').tap();
  await p.locator('#query').fill(q);
}
async function position(p){
  return p.locator('.timeline').evaluate(el=>[el.scrollLeft,el.scrollTop]);
}
async function verifyHit(p,id){
  await p.waitForFunction(s=>{
    const el=document.querySelector('.timeline .act[data-id="'+s+'"]');
    if(!el)return false;
    const r=el.getBoundingClientRect();
    const at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return el.contains(at);
  },id);
}
try{
  browser=await chromium.launch();
  await check('Guest picks survive reload and show overlaps in the itinerary',async()=>{
    const p=await phone();
    await act(p,'F-a1').tap();
    await chosen(p,'F-a1');
    await act(p,'F-b1').tap();
    await p.reload();
    await chosen(p,'F-a1');
    await chosen(p,'F-b1');
    await done(p);
    await nav(p,'picks').tap();
    assert.equal(await p.locator('.setrow').count(),2);
    assert.equal(await p.locator('.conflict').count(),2);
    await action(p,'share').tap();
    const plan=await sheet(p).locator('#copy').inputValue();
    assert.match(plan,/Faouzia/);
    assert.match(plan,/Nezza/);
    assert.ok(plan.includes(url+'/')&&!plan.includes('#join='));
    await dismiss(p);
    await action(p.locator('#view'),'pick','F-b1').tap();
    assert.equal(await p.locator('.conflict').count(),0);
    await nav(p,'schedule').tap();
    await chosen(p,'F-b1',false);
  });
  await check('Guest picks copy into a new profile by consent, without joining a group',async()=>{
    const p=await phone();
    await act(p,'F-a1').tap();
    await register(p,'River Stone');
    await form(p,'importGuest').waitFor();
    await chosen(p,'F-a1',false);
    await save(p,'importGuest');
    await chosen(p,'F-a1');
    await sheet(p).waitFor({state:'hidden'});
    assert.match(await p.locator('#crew').innerText(),/Just me/);
    await p.reload();
    await p.locator('#account[aria-label="Profile for River Stone"]').waitFor();
    await chosen(p,'F-a1');
  });
  await check('Private sign-in code works on a second device and after sign out',async()=>{
    const a=await phone(),b=await phone();
    const code=await register(a,'Sky Carter');
    await dismiss(a);
    await pick(a,'F-b1');
    await login(b,code);
    await dismiss(b);
    await chosen(b,'F-b1');
    await b.locator('#account').tap();
    await action(sheet(b),'logout').tap();
    await b.locator('#account[aria-label="Sign in"]').waitFor();
    await chosen(b,'F-b1',false);
    await login(b,code);
    await dismiss(b);
    await chosen(b,'F-b1');
    assert.equal(b.url(),url+'/');
  });
  await check('Create, invite, join, concurrent picks, filter, private and family switching, removal',async()=>{
    const a=await phone();
    await register(a,'Ranger Dave');
    await dismiss(a);
    await pick(a,'F-a1');
    await nav(a,'groups').tap();
    await newGroup(a,'Bay Crew');
    await chosen(a,'F-a1',false);
    await action(sheet(a),'invite').tap();
    await save(a,'invite');
    const link=await a.locator('#sheet.invite #copy').inputValue();
    assert.ok(link.startsWith(url+'/#join='));
    await dismiss(a);
    const b=await phone(link,375);
    assert.equal(b.url(),url+'/');
    await register(b,'Autumn Leaf',true);
    assert.ok(await form(b,'join').locator('[name="code"]').inputValue());
    await save(b,'join');
    await b.locator('#crew .scope').filter({hasText:'Bay Crew'}).waitFor();
    await changed(a);
    await a.locator('.faces button').filter({hasText:'Autumn Leaf'}).waitFor();
    await Promise.all([pick(a,'F-c1'),pick(b,'F-b1')]);
    await Promise.all([changed(a),changed(b)]);
    await act(a,'F-b1').locator('.dots').waitFor();
    await act(b,'F-c1').locator('.dots').waitFor();
    await a.locator('.faces button').filter({hasText:'Autumn Leaf'}).tap();
    assert.match(await a.locator('.filter-note').innerText(),/Autumn Leaf/);
    assert.ok(await act(a,'F-c1').evaluate(el=>el.classList.contains('faded')));
    assert.ok(await act(a,'F-b1').evaluate(el=>!el.classList.contains('faded')));
    await action(a,'layout','list').tap();
    assert.deepEqual(await a.locator('.setrow strong').allTextContents(),['Nezza']);
    await action(a,'layout','grid').tap();
    await action(a,'reset').first().tap();
    await nav(a,'groups').tap();
    await newGroup(a,'Hill Family','family');
    await dismiss(a);
    await chosen(a,'F-c1',false);
    await chosen(a,'F-a1',false);
    await pick(a,'F-d1');
    await switchTo(a,'Just me');
    await chosen(a,'F-a1');
    await chosen(a,'F-d1',false);
    await chosen(a,'F-c1',false);
    await switchTo(a,'Bay Crew');
    await chosen(a,'F-c1');
    await chosen(a,'F-d1',false);
    await chosen(a,'F-a1',false);
    await nav(a,'groups').tap();
    await action(sheet(a),'remove').tap();
    await save(a,'remove');
    await a.locator('#sheet.groups').waitFor();
    assert.equal(await a.locator('#sheet .member').count(),1);
    await dismiss(a);
    await changed(b);
    await b.locator('#crew .scope').filter({hasText:'Just me'}).waitFor();
    await done(b);
    await chosen(b,'F-b1',false);
    await nav(b,'groups').tap();
    assert.equal(await b.locator('.room').filter({hasText:'Bay Crew'}).count(),0);
    await switchTo(a,'Hill Family');
    await chosen(a,'F-d1');
  });
  await check('A 503 queues one desired pick; retry and reload confirm it reached the server',async()=>{
    const p=await phone();
    await register(p,'Reed Winter');
    await dismiss(p);
    await p.route(url+'/api/pick',r=>r.fulfill({status:503,json:{error:'Temporary outage'}}),{times:1});
    await act(p,'F-a1').tap();
    await chosen(p,'F-a1');
    await p.locator('#notice').filter({hasText:'waiting to sync'}).waitFor();
    const saved=p.waitForResponse(r=>r.url()===url+'/api/pick'&&r.status()===200);
    await action(p,'refresh').tap();
    await saved;
    await done(p);
    await p.reload();
    await done(p);
    await chosen(p,'F-a1');
  });
  await check('Offline taps collapse to the last choice and sync on reconnect',async()=>{
    const p=await phone();
    await register(p,'Reed Winter');
    await dismiss(p);
    const writes=[];
    p.on('request',r=>{if(r.url()===url+'/api/pick')writes.push(r.postDataJSON());});
    await p.context().setOffline(true);
    await p.locator('#notice').filter({hasText:'Offline'}).waitFor();
    await act(p,'F-a1').tap();
    await act(p,'F-a1').tap();
    await act(p,'F-b1').tap();
    await chosen(p,'F-a1',false);
    await chosen(p,'F-b1');
    assert.equal(writes.length,0);
    const saved=p.waitForResponse(r=>r.url()===url+'/api/pick'&&r.request().postDataJSON().act==='F-b1'&&r.status()===200);
    await p.context().setOffline(false);
    await saved;
    await done(p);
    assert.ok(writes.every(r=>r.act!=='F-a1'||!r.on));
    await p.reload();
    await done(p);
    await chosen(p,'F-a1',false);
    await chosen(p,'F-b1');
  });
  await check('A remote change leaves search focus, selection and profile drafts intact',async()=>{
    const a=await phone(),b=await phone();
    const code=await register(a,'Autumn Leaf');
    await dismiss(a);await login(b,code);await dismiss(b);
    await search(a,'rufus');
    await a.locator('#query').evaluate(e=>e.setSelectionRange(1,3));
    await pick(b,'F-a1');
    await changed(a);
    await chosen(a,'F-a1');
    assert.deepEqual(await a.evaluate(()=>{
      const e=document.activeElement;
      return [e.id,e.value,e.selectionStart,e.selectionEnd];
    }),['query','rufus',1,3]);
    await dismiss(a);
    await a.locator('#account').tap();
    const name=form(a,'profile').locator('[name="name"]');
    await name.fill('Draft Name');
    await pick(b,'F-b1');
    await changed(a);
    await chosen(a,'F-b1');
    assert.equal(await name.inputValue(),'Draft Name');
    assert.ok(await name.evaluate(e=>e===document.activeElement));
  });
  await check('Touch hold opens details on release without adding a pick',async()=>{
    const p=await phone();
    const target=act(p,'F-b1');
    await target.evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
    await verifyHit(p,'F-b1');
    const r=await target.boundingBox();
    const session=await p.context().newCDPSession(p);
    await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width/2,y:r.y+r.height/2}]});
    // Hold beyond the gesture threshold and inspect the sheet while still down.
    const start=await p.evaluate(()=>performance.now());
    await p.waitForFunction(t=>performance.now()-t>550,start);
    assert.equal(await sheet(p).isVisible(),false);
    await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await p.locator('#sheet.set').waitFor();
    assert.equal(await p.locator('#sheetTitle').textContent(),'Nezza');
    await chosen(p,'F-b1',false);
    await session.detach();
  });
  await check('Phones at 360, 375, 390, 414 and 430 px fit four stages and non-overlapping cards',async()=>{
    const p=await phone();
    for(const width of [360,375,390,414,430]){
      await p.setViewportSize({width,height:844});
      let count=0;
      for(const i of [0,1,2]){
        await action(p,'day',i).tap();
        const metrics=await p.evaluate(()=>{
          const t=document.querySelector('.timeline'),cols=[...t.querySelectorAll('.col')];
          const r=t.getBoundingClientRect(),four=cols[3].getBoundingClientRect();
          const overlaps=[];
          for(const col of cols){
            const cards=[...col.querySelectorAll('.act')].sort((a,b)=>a.offsetTop-b.offsetTop);
            cards.slice(1).forEach((card,i)=>{
              if(card.getBoundingClientRect().top+.1<cards[i].getBoundingClientRect().bottom)overlaps.push(card.dataset.id);
            });
          }
          return {overflow:document.documentElement.scrollWidth-innerWidth,stages:cols.length,
            fourth:four.right-r.right,overlaps,count:t.querySelectorAll('.act').length};
        });
        assert.ok(metrics.overflow<=0,width+'px page overflow '+metrics.overflow);
        assert.equal(metrics.stages,8);
        assert.ok(metrics.fourth<=1,width+'px fourth stage exceeds grid by '+metrics.fourth);
        assert.deepEqual(metrics.overlaps,[]);
        count+=metrics.count;
      }
      assert.equal(count,156);
    }
    await act(p,'U-f3').evaluate(el=>el.scrollIntoView({block:'center',inline:'center'}));
    await verifyHit(p,'U-f3');
    const r=await act(p,'U-f3').boundingBox();
    await p.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
    await chosen(p,'U-f3');
    await chosen(p,'U-f4',false);
  });
  await check('Corrected set times, search aliases, jump to another day and map zoom',async()=>{
    const p=await phone();
    await search(p,'hyperbeam');
    assert.match(await p.locator('#results').innerText(),/8:25–9:55 PM · SOMA/);
    for(const [q,id] of [['yosuke','F-e6'],['1-800 Girls','A-e2'],['ben bohmer','A-e5'],['rufus','U-a7']]){
      await p.locator('#query').fill(q);
      assert.equal(await action(p,'jump',id).count(),1);
    }
    await p.locator('#query').fill('Marlon Funaki');
    assert.equal(await action(p,'jump').count(),2);
    assert.match(await action(p,'jump','U-c7').innerText(),/1:50–2:30 PM · Sutro/);
    await action(p,'jump','U-c7').tap();
    await verifyHit(p,'U-c7');
    assert.equal(await action(p,'day',2).getAttribute('aria-pressed'),'true');
    await nav(p,'map').tap();
    await p.waitForFunction(()=>document.querySelector('.mapbox img')?.naturalWidth>0);
    const width=()=>p.locator('.mapbox img').evaluate(e=>e.offsetWidth);
    const before=await width();
    await action(sheet(p),'zoom',1).tap();
    assert.ok(await width()>before);
    assert.equal(await p.evaluate(()=>visualViewport.scale),1);
  });
  await check('Late-stage picks preserve both scroll axes across a server round trip and a remote edit',async()=>{
    const a=await phone(),b=await phone();
    const code=await register(a,'Autumn Leaf');
    await dismiss(a);await login(b,code);await dismiss(b);
    await search(a,'Romy');
    await action(a,'jump','F-f11').tap();
    await verifyHit(a,'F-f11');
    const before=await position(a);
    assert.ok(before.every(v=>v>0),'expected horizontal and vertical scroll after jump');
    await pick(a,'F-f11');
    assert.deepEqual(await position(a),before);
    await pick(b,'F-a1');
    await changed(a);
    await chosen(a,'F-a1');
    assert.deepEqual(await position(a),before);
    await chosen(a,'F-f11');
  });
  await check('Compare groups shows shared sets and excludes the personal schedule',async()=>{
    const p=await phone();await register(p,'Fern Bay');await dismiss(p);
    await pick(p,'F-d1');
    await nav(p,'groups').tap();await newGroup(p,'Bluegrass');await dismiss(p);
    await pick(p,'F-a1');await pick(p,'F-b1');
    await nav(p,'groups').tap();await newGroup(p,'Festival family','family');await dismiss(p);
    await pick(p,'F-b1');await nav(p,'groups').tap();await action(sheet(p),'compare').tap();
    await p.locator('#comparisons .match').first().waitFor();
    assert.equal(await p.locator('.match').count(),1);
    assert.match(await p.locator('.match').innerText(),/Nezza/);
    assert.equal(await p.locator('.match b').count(),2);
    await p.locator('#shared').uncheck();
    assert.equal(await p.locator('.match').count(),2);
    assert.equal(await action(sheet(p),'jump','F-d1').count(),0);
    await action(sheet(p),'jump','F-a1').tap();
    await chosen(p,'F-a1',false);
  });
  await check('Private festival, paste, edit and share with one group, with calendar export',async()=>{
    const p=await phone();
    await register(p,'Bay Tester');await newGroup(p,'Local group');
    await action(sheet(p),'invite').tap();await save(p,'invite');
    const link=await p.locator('#sheet.invite #copy').inputValue();await dismiss(p);
    await nav(p,'festival').tap();await action(sheet(p),'newEvent').tap();
    for(const [k,v] of Object.entries({name:'August Sound',venue:'The Park',city:'San Francisco'}))await form(p,'publish').locator('[name='+k+']').fill(v);
    await p.locator('[name=timezone]').selectOption('America/Los_Angeles');
    await p.locator('summary').click();
    await p.locator('#paste').fill('2027-08-01 | 23:00 | 00:30 | Stage 1 | Late Band\n2027-08-02 | 12:00 | 13:30 | Stage 2 | Noon Band');
    await action(sheet(p),'batch').tap();
    await save(p,'publish');await p.locator('h1').filter({hasText:'August Sound'}).waitFor();
    const id=await p.locator('.act').first().getAttribute('data-id');
    await pick(p,id);await p.reload();await chosen(p,id);
    await nav(p,'festival').tap();await action(sheet(p),'editEvent').tap();
    await action(sheet(p),'editSet',0).tap();await p.locator('#start').fill('22:50');await action(sheet(p),'addSet').tap();
    await save(p,'publish');await p.locator('#sheet').waitFor({state:'hidden'});await chosen(p,id);
    const b=await phone(link);await register(b,'Green Field',true);await save(b,'join');
    await act(b,id).locator('.dots').waitFor();
    await nav(b,'festival').tap();assert.equal(await action(sheet(b),'editEvent').count(),0);await dismiss(b);
    await nav(p,'picks').tap();await action(p,'share').tap();
    const download=p.waitForEvent('download');await action(sheet(p),'calendar').tap();
    const result=await download;
    const data=await (await import('node:fs/promises')).readFile(await result.path(),'utf8');
    assert.match(data,/DTSTART:20270802T055000Z/);
    assert.match(data,/DTEND:20270802T073000Z/);
    await dismiss(p);
    await nav(p,'festival').tap();await action(sheet(p),'festivalSelect','ol26').tap();await chosen(p,'F-a1',false);
  });

  assert.deepEqual(unexpected,[],'browser tried to leave local server');
  assert.deepEqual(errors,[],'uncaught page exceptions');
  console.log(checked+' browser scenarios passed, '+failed+' failed.');
  if(failed)process.exitCode=1;
}finally{
  await browser?.close();
  await close();
}
