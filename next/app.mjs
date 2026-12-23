import { FESTIVALS, matches } from './catalog.mjs';
const $ = selector => document.querySelector(selector);
const esc = v => String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const paths={
 search:'M16 16l5 5M18 10a8 8 0 1 0-16 0a8 8 0 1 0 16 0',
 clock:'M12 7v5l4 2M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 list:'M8 5h13M8 12h13M8 19h13M3 5h.1M3 12h.1M3 19h.1',
 map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6 3V6',
 star:'M12 2l3.1 6.4 7 .9-5.1 5 1.3 7-6.3-3.4-6.3 3.4 1.3-7-5.1-5 7-.9z',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 group:'M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M2 20a7 6 0 0 1 14 0M16 4a3.5 3.5 0 0 1 0 7M18 14q4 1 4 6',
 pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 cal:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',
 share:'M12 15V2M7 7l5-5 5 5M5 10H3v11h18V10h-2',
 down:'M6 9l6 6 6-6', plus:'M5 12h14M12 5v14', check:'M4 12l5 5L20 6', close:'M5 5l14 14M19 5L5 19',
 filter:'M3 7h9m4 0h5M3 17h4m4 0h10M12 4v6m-5 4v6',
 arrow:'M4 12h16m-6-6 6 6-6 6', warn:'M12 3L1 21h22zM12 10v4m0 3v.2',
 info:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 11v6m0-10v.2'
};
const icon=(k,size=18)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
$('[data-icon]').outerHTML=icon('search');
const btn=(action,txt,cls='',value='',attrs='')=>`<button type="button" class="${cls}" data-do="${action}" data-v="${esc(value)}" ${attrs}>${txt}</button>`;
const colors=['#157361','#cb452d','#6e57ab','#9a4a73','#316b9d','#a36308','#5f792b','#ad3155','#32403e','#164797','#974838','#007887'];
const initials=p=>esc(p.name.trim().split(/\s+/).slice(0,2).map(n=>Array.from(n)[0]).join('').toUpperCase());
const badge=p=>`<span class="face" style="--who:${p.color}">${initials(p)}</span>`;
const plural=(n,s='pick')=>`${n} ${s}${n===1?'':'s'}`;
const time=m=>`${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,'0')}`;
const period=m=>m%1440<720?'AM':'PM';
const range=a=>`${time(a.start)}${period(a.start)!==period(a.end)?' '+period(a.start):''}–${time(a.end)}`;
const when=a=>`${range(a)} ${period(a.end)}`;
const date=(d,fmt={month:'short',day:'numeric'})=>new Date(d.date+'T12:00:00Z').toLocaleDateString('en-US',{...fmt,timeZone:'UTC'});
const storage={
 get(k,f=null){try{return JSON.parse(localStorage.getItem('herd2.'+k))??f}catch{return f}},
 put(k,v){try{if(v==null)localStorage.removeItem('herd2.'+k);else localStorage.setItem('herd2.'+k,JSON.stringify(v));return true}catch{return false}}
};
let events=[];
let festival=FESTIVALS.find(f=>f.id===storage.get('event'))||FESTIVALS[0];
let acts, index, day, page='schedule',layout=storage.get('layout','grid'),genre='',focus='',popular=false;
let people=[],groups=[],picks={},user=null,group=null,personal=[],verified=false,online=false;
let requested='',revision=0,inflight=false,changing=false,authBusy=false,notice='',timer,opening=true;
let guest=storage.get('guest.'+festival.id,[]), invite='';
let activeModal='',modalValue='',zoom=1,signature='',lastPaint='',saveTimer;
const sheet=$('#sheet');
function initEvent(){
  day=festival.days[0];
  acts=festival.days.flatMap((d,i)=>d.acts.map(a=>({...a,day:i,stageName:d.stages.find(s=>s.id===a.stage).name}))).sort((a,b)=>a.day-b.day||a.start-b.start);
  index=new Map(acts.map(a=>[a.id,a]));
  guest=storage.get('guest.'+festival.id,[]);
  resetFilters();
}
function resetFilters(){genre='';focus='';popular=false}
initEvent();
function toast(t){
  $('#toast').textContent=t;$('#toast').classList.add('show');
  clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),3200)
}
function myPicks(){return user?picks[user.id]||[]:guest}
function attending(id){return people.filter(p=>picks[p.id]?.includes(id))}
function collisions(a){return myPicks().map(id=>index.get(id)).filter(b=>b&&a.id!==b.id&&b.day===a.day&&a.start<b.end&&a.end>b.start)}
const selected=id=>myPicks().includes(id);
const scope=()=>[user?.id,festival.id,group?.id||''].join('.');
const backlog=()=>storage.get('queue.'+scope(),{});
function saveOwn(){
  if(user)storage.put('own.'+scope(),myPicks());
  else if(!storage.put('guest.'+festival.id,guest))toast('Storage unavailable. These picks will last only while this tab is open.');
}
async function api(name,body){
  const res=await fetch('/api/'+name,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify({...body,user:user?.id}):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)});
  const json=await res.json().catch(()=>null);
  if(!res.ok||!json)throw Object.assign(new Error(json?.error||'Could not sync. Please try again.'),{status:res.status});
  return json;
}
const fetchState=(key,event=festival.id)=>api('state?'+new URLSearchParams({festival:event,group:key,version:event===festival.id?festival.version||0:0}));
function overlay(){
  if(!user)return;
  const ids=new Set(picks[user.id]||[]);
  const pending=queue();let changed=false;
  for(const [id,v] of Object.entries(pending)){
    if(!index.has(id)){delete pending[id];changed=true;continue}
    v.on?ids.add(id):ids.delete(id);
  }
  if(changed){putQueue(pending);toast('A removed set could no longer be saved.')}
  for(const id of ids)if(!index.has(id))ids.delete(id);
  picks[user.id]=[...ids];if(!group)personal=[...ids];saveOwn();
}
function useEvent(f){
  const oldDate=f.id===festival.id?day.date:'';
  festival=f;initEvent();day=f.days.find(d=>d.date===oldDate)||day;
  signature='';title();personal=[];picks={};
  if(activeModal==='set'||activeModal==='search'||activeModal==='comparison')close()
}
function clearSession(){
  const oldEvents=events;events=[];storage.put('offlineProgram',null);
  if(festival.version)useEvent(FESTIVALS[0]);
  if(user){
    for(const key of ['',...groups.map(g=>g.id)])for(const f of [...FESTIVALS,...oldEvents])storage.put('own.'+[user.id,f.id,key].join('.'),null);
  }
  try{sessionStorage.removeItem('herd.room')}catch{}
  storage.put('last',null);user=null;groups=[];people=[];picks={};group=null;personal=[];requested='';resetFilters()
}
async function refresh(key=requested,explicit=false,event=festival.id){
  if(inflight||authBusy||changing&&!explicit||!navigator.onLine){if(!navigator.onLine)online=false;status();return false}
  const request=++revision;
  if(explicit)changing=true;
  try{
    let d=await fetchState(key,event);
    if(request!==revision)return false;
    if(d.unavailable){
      event=FESTIVALS[0].id;d=await fetchState(key,event);
      if(request!==revision)return false;
      if(festival.version)toast('This lineup isn’t shared here. Showing the public schedule.');
    }
    if(key&&!opening&&key!==requested&&event===FESTIVALS[0].id&&festival.id===event&&d.events?.length){
      const shared=d.events.find(f=>f.links.includes(key));
      if(shared){event=shared.id;d=await fetchState(key,event)}
      if(d.unavailable)return refresh('',true,FESTIVALS[0].id);
    }
    if(request!==revision)return false;
    if(user&&d.user?.id!==user.id){clearSession();close();render();toast('Your sign-in changed. Showing your personal schedule.');return refresh('',true,FESTIVALS[0].id)}
    events=d.events||[];
    const info=events.find(f=>f.id===event);
    if(!d.user&&event.startsWith('ev_'))event=FESTIVALS[0].id;
    if(d.program&&info)useEvent({...d.program,id:event,version:info.version});
    else if(event!==festival.id)useEvent(FESTIVALS.find(f=>f.id===event)||FESTIVALS[0]);
    storage.put('event',festival.id);
    if(d.user&&d.program)storage.put('offlineProgram',{id:d.user.id,festival});
    else if(!festival.version)storage.put('offlineProgram',null);
    if(key!==requested||!group&&key)resetFilters();
    online=true;verified=true;notice='';opening=false;
    const leftGroup=groups.some(g=>!d.groups.some(n=>n.id===g.id));
    ({people,groups,picks,user,group}=d);requested=group?.id||'';
    if(activeModal==='comparison'&&leftGroup)groupsPanel();
    if(focus&&!people.some(p=>p.id===focus))focus='';
    if(user){
      storage.put('last',{id:user.id});
      try{sessionStorage.setItem('herd.room',JSON.stringify({id:user.id,group:requested}))}catch{}
      if(!group)personal=picks[user.id]||[];
      overlay();
    }else storage.put('last',null);
    render();
    if(user&&Object.keys(queue()).length)setTimeout(flush,0);
    return true
  }catch(e){
    if(request!==revision)return false;
    if(key&&[401,403,400].includes(e.status)){
      if(e.status===403&&storage.get('last')?.id){const removed=[storage.get('last').id,event,key].join('.');storage.put('queue.'+removed,null);storage.put('own.'+removed,null)}
      if(key===requested&&group){storage.put('queue.'+scope(),null);storage.put('own.'+scope(),null);group=null;people=[];picks={};requested='';verified=false;close();render()}
      toast(e.message);return refresh('',true)
    }
    online=false;if(explicit)toast('Could not refresh. Check your connection.');return false
  }finally{if(request===revision){changing=false;opening=false;status()}}
}
// Each queued item is a desired value, never a replacement for the crew.
// Store each queue under the original signed-in account, event and group.
let volatile={};
function queue(){return volatile[scope()]||backlog()}
function putQueue(q){
  if(!storage.put('queue.'+scope(),q)){volatile[scope()]=q;notice='Storage unavailable. Keep this tab open to finish saving.'}
  else delete volatile[scope()];
}
async function flush(){
  if(inflight||!verified||!user||!navigator.onLine||authBusy||changing)return;
  const original=scope();inflight=true;++revision;status();let failed=false;
  try{
    while(scope()===original){
      const [act,item]=Object.entries(queue())[0]||[];if(!act)break;
      try{
        await api('pick',{festival:festival.id,group:group?.id||'',act,on:item.on});
        if(scope()!==original)break;
        const q=queue();if(q[act]?.stamp===item.stamp){delete q[act];putQueue(q)}
        online=true;
      }catch(e){
        failed=true;
        if([401,403,409,400].includes(e.status)){verified=false;toast(e.message);setTimeout(()=>refresh(requested,true),50)}
        else{online=false;clearTimeout(saveTimer);saveTimer=setTimeout(()=>refresh(),7000)}
        break
      }
    }
  }finally{inflight=false;status();if(!failed&&scope()===original)refresh()}
}
function pick(id){
  if(changing||authBusy)return toast('One moment while your schedule loads.');
  const on=!selected(id);
  const list=on?[...myPicks(),id]:myPicks().filter(v=>v!==id);
  if(user){
    if(!verified&&online)return toast('Please refresh your account before editing.');
    picks[user.id]=list;if(!group)personal=[...list];
    const q=queue();q[id]={on,stamp:crypto.randomUUID()};putQueue(q);
  }else guest=list;
  ++revision;opening=false;saveOwn();render();
  if(user)flush();else if(on&&list.length===1)toast('Saved on this device. Find it in My picks.');
  if(on&&collisions(index.get(id)).length)toast('Overlapping sets. Check My picks to compare times.');
}
function status(){
  const n=user?Object.keys(queue()).length:0;
  const msg=notice||(opening?'Loading saved picks…':changing?'Opening schedule…':!online?(user?`Offline · ${n?plural(n)+' waiting to sync':'Showing your last schedule'}.${group?' Group updates paused.':''}`:'Offline · Picks stay on this device.'):n?`Saving ${plural(n)}…`:'');
  $('#notice').innerHTML=msg?esc(msg)+(!online&&!opening?btn('refresh','Retry','link'):''):'';
}
function title(){
  document.body.classList.toggle('personal-event',!!festival.version);
  $('#stamp').textContent=festival.name+' '+festival.year+' - Love Woody';
  const first=festival.days[0],last=festival.days.at(-1);
  const dates=date(first)+(last===first?'':'–'+(first.date.slice(0,7)===last.date.slice(0,7)?Number(last.date.slice(8)):date(last)));
  const past=new Date().toLocaleDateString('sv-SE',{timeZone:festival.timezone})>last.date;
  $('#title').innerHTML=`<div class="eyebrow">${past?'Archive':'Festival'} &nbsp; / &nbsp; ${dates}, ${festival.year}</div><h1>${esc(festival.name)}</h1><div class="location">${icon('pin',15)} ${esc(festival.venue)} · ${esc(festival.city)}</div>`;
}
function nav(){
  $('#nav').innerHTML=[['schedule','grid','Schedule'],['picks','star','My picks'],['groups','group','Groups'],['festival','cal','Festivals'],...(festival.map?[['map','map','Map']]:[])].map(([k,i,t])=>btn(k,icon(i,21)+t+(k==='picks'&&myPicks().length?`<b>${myPicks().length}</b>`:''),page===k?'active':'','','aria-current="'+(page===k?'page':'false')+'"')).join('');
}
function render(){
  const sig=JSON.stringify([festival.id,page,day.date,layout,focus,genre,popular,user,groups,group,people,picks,guest]);
  if(signature===sig){status();return}
  signature=sig;
  const old=$('.timeline'),top=old?.scrollTop||0,left=old?.scrollLeft||0;
  const same=lastPaint===day.date+page+festival.id;
  lastPaint=day.date+page+festival.id;
  const prevFocus=document.activeElement?.dataset.id,strip=$('.faces')?.scrollLeft||0;
  $('#account').innerHTML=user?badge(user)+`<span>${esc(user.name)}</span>`:'Sign in';
  $('#account').setAttribute('aria-label',user?'Profile for '+user.name:'Sign in');
  $('#crew').innerHTML=`<div class="crew-line">${btn('groups',icon(group?'group':'user',17)+`<span>${esc(group?.name||'Just me')}</span>`+icon('down',15),'scope')}${group?`<span class="muted">${people.length} in group</span>`:`<span class="muted">${user?'Private picks':'On this device'}</span>`}${btn('groups',icon('plus',16)+(group?'Manage':'Join a group'),'link push')}</div>`+
    (group&&page==='schedule'?`<div class="faces">${people.map(p=>btn('person',badge(p)+esc(p.name),focus===p.id?'chosen':'',p.id)).join('')}</div>`:'');
  if($('.faces'))$('.faces').scrollLeft=strip;
  nav();status();
  $('#view').innerHTML=page==='picks'?itinerary():schedule();
  if(same&&$('.timeline')){$('.timeline').scrollTop=top;$('.timeline').scrollLeft=left}
  if(prevFocus)document.querySelector('[data-id="'+CSS.escape(prevFocus)+'"]')?.focus({preventScroll:true});
  if(activeModal==='set'&&index.has(modalValue))showSet(modalValue);
  if(activeModal==='groups'){const pos=sheet.scrollTop;groupsPanel();sheet.scrollTop=pos}
  updateTrail()
}
function dayTab(d,i){
  return btn('day',`<span>${d.name}</span><small>${date(d)}</small>`,day===d?'active':'',i,`aria-pressed="${day===d}"`)
}
const visible=a=>(!genre||genre===a.genre)&&(!focus||picks[focus]?.includes(a.id))&&(!popular||attending(a.id).length>=5);
const selectedFilters=()=>[genre,focus&&people.find(p=>p.id===focus)?.name,popular&&'Popular (5+)'].filter(Boolean);
function schedule(){
  const shown=acts.filter(a=>a.day===festival.days.indexOf(day)&&visible(a));
  const filters=selectedFilters();
  return `<section class="controls"><div class="days">${festival.days.map(dayTab).join('')}</div>
    <div class="actions">${btn('filters',icon('filter',17)+'Filters'+(filters.length?' · '+filters.length:''),filters.length?'outline chosen':'outline')}
    <div class="switch">${['grid','list'].map(k=>btn('layout',icon(k,17)+`<span>${k==='grid'?'Grid':'List'}</span>`,layout===k?'active':'',k,`aria-label="${k} view" aria-pressed="${layout===k}"`)).join('')}</div></div></section>
    ${filters.length?`<div class="filter-note">${esc(filters.join(' · '))} · ${plural(shown.length,'set')} ${btn('reset','Clear filters','link push')}</div>`:''}
    ${shown.length&&layout==='grid'?'<div class="trail"><span>Tap to pick · Hold for details</span>'+btn('pan','More stages'+icon('arrow',14),'','', 'id="pan"')+'</div>':''}
    ${!shown.length?empty('No matching sets',btn('reset','Clear filters','outline')):layout==='grid'?grid():`<section class="rows">${shown.map(a=>row(a)).join('')}</section>`}
    <div class="hint">${layout==='grid'?'Tap a set to pick it. Hold for details and friends.':'Tap a name to see details. Tap the star to pick a set.'} All times local.</div>`;
}
function dots(a,n=2){
  if(!group)return '';
  const who=attending(a.id).filter(p=>p.id!==user.id);
  return who.length?`<span class="dots">${who.slice(0,n).map(badge).join('')}${who.length>n?'+'+(who.length-n):''}</span>`:''
}
// Keep a single time axis for every stage. Stretch only intervals where a
// short set needs more space, including the two 20-minute Dolores' sets.
function updateTrail(){
  const box=$('.timeline'),b=$('#pan');
  if(!box||!b)return;
  b.hidden=box.scrollWidth<=box.clientWidth+2;
  b.style.display=b.hidden?'none':'inline-flex';
  b.innerHTML=box.scrollLeft>box.scrollWidth-box.clientWidth-4?'First stages':('More stages'+icon('arrow',14));
}
window.addEventListener('resize',updateTrail);
document.addEventListener('scroll',e=>{if(e.target.matches?.('.timeline'))updateTrail()},true);
function grid(){
  const lo=Math.floor(Math.min(...day.acts.map(a=>a.start))/60)*60, hi=Math.ceil(Math.max(...day.acts.map(a=>a.end))/60)*60;
  const y={[lo]:0};
  for(let t=lo+1;t<=hi;t++)y[t]=Math.max(y[t-1]+1.88,...day.acts.filter(a=>a.end===t).map(a=>y[a.start]+68));
  const hrs=Array.from({length:(hi-lo)/60},(_,i)=>lo+i*60);
  const marks=hrs.map(t=>`<span class="hour" style="top:${y[t]}px;height:${y[t+60]-y[t]}px"><b>${time(t).split(':')[0]}</b>${period(t)}</span>`).join('');
  return `<div class="timeline" tabindex="0" aria-label="Stage schedule, scroll across for more stages"><div class="columns" style="--height:${y[hi]}px;--count:${day.stages.length}">
  <section class="rail"><div class="stage">${icon('clock',15)}</div><div class="track">${marks}</div></section>${day.stages.map(({id,name},i)=>`<section class="col c${i%8}"><div class="stage" title="${esc(name)}">${esc(name)}</div>
   <div class="track">${hrs.map(t=>`<i style="top:${y[t]}px"></i>`).join('')}${day.acts.filter(a=>a.stage===id).map(a=>{
     const h=y[a.end]-y[a.start]-4,w=attending(a.id).length;
     return `<button data-do="pick" data-id="${a.id}" data-v="${a.id}" aria-label="${esc(a.name)}, ${when(a)}, ${esc(name)}" aria-pressed="${selected(a.id)}" class="act ${selected(a.id)?'mine':''} ${visible(a)?'':'faded'} ${h<83?'short':''}" style="top:${y[a.start]+2}px;height:${h}px">
     <strong>${esc(a.name)}</strong><small>${range(a)}</small><span class="foot">${dots(a,1)}${w>=5?'🔥':''}${selected(a.id)?icon('check',16):''}</span></button>`
   }).join('')}</div></section>`).join('')}</div></div>`
}
function row(a,mode=''){
  const si=festival.days[a.day].stages.findIndex(s=>s.id===a.stage);
  const overlaps=mode==='plan'?collisions(a):[];
  return `<div class="setrow c${si%8}">${btn(mode==='search'?'jump':'set',`<span class="rowbody"><strong>${esc(a.name)}</strong><small>${mode==='search'?festival.days[a.day].name+' · ':''}${when(a)} · ${esc(a.stageName)}</small>${overlaps.length?`<small class="conflict">${icon('warn',14)} Overlaps ${esc(overlaps.map(b=>b.name).join(', '))}</small>`:''}</span>${dots(a,3)}`,'rowmain',a.id)}
   ${btn('pick',icon('star',21),'star '+(selected(a.id)?'marked':''),a.id,`aria-label="Pick ${esc(a.name)}" aria-pressed="${selected(a.id)}"`)}</div>`
}
const empty=(hint,actions)=>`<div class="empty">${icon('star',28)}<h3>${esc(hint)}</h3>${actions}</div>`;
function itinerary(){
  const list=acts.filter(a=>selected(a.id));
  return `<section class="planhead"><h2>My picks <small>${list.length}</small></h2>${list.length?btn('share',icon('share',17)+'Share plan','outline'):''}</section>${!list.length?empty('Pick your first set',btn('schedule','Explore schedule','primary')):festival.days.map((d,i)=>{
    const items=list.filter(a=>a.day===i);if(!items.length)return '';
    return `<h3 class="dayhead">${d.name} · ${date(d)}</h3><section class="rows">${items.map(a=>row(a,'plan')).join('')}</section>`
  }).join('')}`;
}

function modal(name,title,html,value=''){
  activeModal=name;modalValue=value;
  sheet.className=name;
  sheet.innerHTML=`<div class="sheetbar"><h2 id="sheetTitle">${esc(title)}</h2>${btn('close',icon('close',23),'x','','aria-label="Close"')}</div>${html}<div role="alert" id="err"></div>`;
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  sheet.querySelector('[autofocus]')?.focus();
}
function close(){draft=null;if(sheet.open)sheet.close();activeModal='';modalValue='';sheet.replaceChildren()}
sheet.addEventListener('cancel',e=>{e.preventDefault();if(!authBusy&&activeModal!=='privateCode')close()});
sheet.addEventListener('click',e=>{if(e.target===sheet&&!authBusy&&activeModal!=='privateCode'){
  const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
}});
function search(){
  modal('search','Search bands',`<input autofocus type="search" id="query" autocomplete="off" aria-label="Artist name" placeholder="Try Rufus or Ben Bohmer"><div id="results"></div>`);
  const results=()=>{
    const q=$('#query').value.trim(),found=acts.filter(a=>matches(a,q));
    $('#results').innerHTML=q?(found.length?found.map(a=>row(a,'search')).join(''):'<p>No matching artists.</p>'):'<p>Search across every day and stage. Tap a name to jump to the set, or star it here.</p>';
  };
  $('#query').oninput=results;results()
}
function jump(id){
  const a=index.get(id);if(!a)return;
  close();page='schedule';day=festival.days[a.day];layout='grid';resetFilters();render();
  const node=$('[data-id="'+id+'"]'),box=$('.timeline');
  box.scrollTop=node.offsetTop-box.clientHeight/2+80;
  box.scrollLeft=node.closest('.col').offsetLeft-box.clientWidth/2+node.offsetWidth/2;
  node.focus({preventScroll:true});node.scrollIntoView({block:'center',inline:'nearest'});
  node.classList.add('found');setTimeout(()=>node.classList.remove('found'),2800);
}
function showSet(id){
  const a=index.get(id),who=attending(id),c=collisions(a);
  modal('set',a.name,`<p class="em">${festival.days[a.day].name} · ${when(a)}</p><p>${esc(a.stageName)} · ${esc(a.genre)}</p>
  ${c.length?`<p class="conflict">Overlaps ${esc(c.map(b=>b.name).join(', '))}</p>`:''}
  ${btn('pick',icon(selected(id)?'check':'star')+(selected(id)?'Remove from picks':'Add to picks'),'primary full',id)}
  ${group?`<h3>Going in ${esc(group.name)}</h3>${who.map(p=>`<div class="member">${badge(p)}${esc(p.name)}</div>`).join('')||'<p>Nobody has picked this yet.</p>'}`:btn('groups','Plan with friends','subtle full')}
  ${btn('jump','Show on schedule','link full',id)}`,id)
}
function filterSheet(){
  modal('filters','Filter schedule',`<form data-form="filters"><label>Genre<select name="genre"><option value="">All genres</option>${[...new Set(acts.map(a=>a.genre))].sort().map(g=>`<option ${genre===g?'selected':''}>${esc(g)}</option>`).join('')}</select></label>
  ${group?`<label>Group member<select name="focus"><option value="">Everyone</option>${people.map(p=>`<option value="${p.id}" ${focus===p.id?'selected':''}>${esc(p.name)}</option>`).join('')}</select></label><label class="check"><input name="popular" type="checkbox" ${popular?'checked':''}>Popular with 5 or more members</label>`:''}
  <p>In the grid, other sets fade. List view shows only matches.</p><button class="primary full">Apply filters</button>${btn('reset','Clear filters','link full')}</form>`)
}
function showMap(){
  zoom=1;
  modal('map','Festival map',`<div class="mapbox"><img alt="${esc(festival.name)} festival grounds map" src="${esc(festival.map)}"></div><div class="mapbuttons">${btn('zoom','−','outline','-1','aria-label="Zoom out"')}<output>100%</output>${btn('zoom','+','outline','1','aria-label="Zoom in"')}</div>`)
}
let draft=null;
function showEvents(){
  const entries=[...events,...FESTIVALS.map(f=>({id:f.id,title:f.name,date:f.days[0].date,public:true}))];
  modal('events','Festivals',`<p>Choose a schedule or build one for your crew.</p>
  <div class="rooms">${entries.map(f=>btn('festivalSelect',icon('cal')+`<span>${esc(f.title)}<small>${date(f,{day:'numeric',month:'short',year:'numeric'})} · ${f.public?'Public schedule':f.mine?'Created by you':'Shared with you'}</small></span>`+icon(festival.id===f.id?'check':'arrow'),'room '+(festival.id===f.id?'current':''),f.id)).join('')}</div>
  ${events.some(f=>f.id===festival.id&&f.mine)?btn('editEvent','Edit lineup & sharing','outline full'):''}
  ${btn('newEvent',icon('plus')+'Create festival','primary full')}
  <p class="muted">${user?'Custom lineups stay private until you share them with a group you own.':'Create a profile to save a new festival. You can browse the public lineup as a guest.'}</p>`)
}
function beginEvent(edit){
  if(!user)return account();
  if(!online||!verified||inflight||Object.keys(queue()).length)return $('#err').textContent='Connect and finish syncing before editing.';
  const owned=groups.filter(g=>g.ownerId===user.id), f=events.find(x=>x.id===festival.id);
  if(edit&&!f?.mine)return;
  draft=edit?{id:f.id,version:f.version,name:festival.name,venue:festival.venue,city:festival.city,timezone:festival.timezone,
    rows:acts.map(a=>({id:a.id,stage:a.stageName,name:a.name,date:festival.days[a.day].date,start:a.start,end:a.end,genre:a.genre})),groups:f.links}:
    {name:'',venue:'',city:'',timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Los_Angeles',rows:[],groups:owned.some(g=>g.id===requested)?[requested]:[]};
  const zones=[...new Set([draft.timezone,'America/Los_Angeles','America/Denver','America/Chicago','America/New_York','UTC',...(Intl.supportedValuesOf?.('timeZone')||[])])];
  modal('editor',edit?'Edit festival':'Create festival',`<form data-form="publish">
    <label>Festival name<input name="name" required maxlength="48" placeholder="Festival name" value="${esc(draft.name)}"></label>
    <div class="twos"><label>Venue<input name="venue" required maxlength="64" placeholder="Venue or park" value="${esc(draft.venue)}"></label><label>City<input name="city" required maxlength="48" placeholder="City" value="${esc(draft.city)}"></label></div>
    <label>Venue time zone<select name="timezone">${zones.map(z=>`<option>${esc(z)}</option>`).join('')}</select></label>
    <fieldset><legend>Share this lineup with</legend>${owned.map(g=>`<label class="check"><input type="checkbox" name="circles" value="${g.id}" ${draft.groups.includes(g.id)?'checked':''}>${esc(g.name)}</label>`).join('')||'<p>Create a group under Groups to share later.</p>'}
    <small>Leave all unchecked for a private festival. Each group keeps separate picks.</small></fieldset>
    <h3 id="setCount"></h3><div id="setList"></div>
    <div id="entry"><div class="twos"><label>Artist<input id="artist" maxlength="100" placeholder="Artist name"></label><label>Stage<input id="stage" placeholder="Stage name" maxlength="60"></label></div>
    <div class="twos"><label>Show date<input id="date" type="date"></label><label>Genre (optional)<input id="genre" maxlength="32" placeholder="Electronic"></label></div>
    <div class="twos"><label>Starts<input id="start" type="time"></label><label>Ends<input id="end" type="time"></label></div>
    <small>An earlier end time means the set finishes after midnight.</small>
    ${btn('addSet','Add set','subtle full')}${btn('cancelSet','Cancel edit','link full')}</div>
    <details><summary>Paste several sets</summary><p>Copy spreadsheet rows with date, start, end, stage, artist and optional genre. Use tabs or vertical bars and 24-hour local time.</p>
    <textarea rows="4" id="paste" placeholder="2027-08-06 | 17:30 | 18:45 | Main | Artist | Rock"></textarea>${btn('batch','Add pasted sets','outline full')}</details>
    <button class="primary full">Save festival</button></form>`);
  editSet(-1);drawRows()
}
const military=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function editSet(n){
  draft.editing=n;
  const a=draft.rows[n],last=draft.rows.at(-1);
  $('#artist').value=a?.name||'';$('#date').value=a?.date||last?.date||'';
  $('#stage').value=a?.stage||last?.stage||'';$('#genre').value=a?.genre||'';
  $('#start').value=a?military(a.start):'';$('#end').value=a?military(a.end):'';
  $('[data-do="addSet"]').textContent=a?'Update set':'Add set';
  $('[data-do="cancelSet"]').style.display=a?'':'none';
  if(a)$('#artist').focus();
}
function drawRows(){
  $('#setCount').textContent=plural(draft.rows.length,'set');
  $('#setList').innerHTML=draft.rows.map((a,i)=>`<div class="setline"><span>${esc(a.name)}<small>${a.date} · ${when(a)} · ${esc(a.stage)}</small></span>${btn('editSet','Edit','link',i)}${btn('removeSet',icon('close'),'x',i,'aria-label="Remove set"')}</div>`).join('');
  $('#err').textContent=''
}
function addRows(batch){
  try{
    if(batch&&draft.editing>=0)throw Error('Finish editing the current set first.');
    const lines=batch?$('#paste').value.trim().split(/\r?\n/).filter(Boolean).map(line=>line.split(/[\t|]/).map(t=>t.trim())):
      [['date','start','end','stage','artist','genre'].map(k=>$('#'+k).value.trim())];
    if(!lines.length||draft.rows.length+lines.length-(draft.editing>=0?1:0)>400)throw Error('Enter up to 400 sets.');
    const rows=draft.rows.slice();
    const mins=t=>{if(!/^([01]?\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Enter start and end times in 24-hour time.');const [h,m]=t.split(':');return +h*60 + +m};
    for(const [i,line] of lines.entries()){
      const [date,from,to,stage,name,genre]=line;
      if(line.length>6||!stage||!name||!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('Check the date, stage and artist for row '+(i+1)+'.');
      const start=mins(from);let end=mins(to);if(end<start)end+=1440;
      if(end===start||end-start>720||end>1800)throw Error('Check the duration for '+name+'. Sets must end by 6 AM the next morning.');
      const n=draft.editing;
      const other=rows.find((a,j)=>j!==n&&a.date===date&&a.stage.toLowerCase()===stage.toLowerCase()&&a.start<end&&a.end>start);
      if(other)throw Error(name+' overlaps '+other.name+' on '+stage+'.');
      rows[n<0?rows.length:n]={date,start,end,stage,name,genre:genre||'Other',id:rows[n]?.id};
    }
    draft.rows=rows;editSet(-1);drawRows();$('#paste').value='';$('#setList').scrollTop=$('#setList').scrollHeight;return true
  }catch(e){$('#err').textContent=e.message;return false}
}
async function saveProgram(data){
  if($('#paste').value.trim()&&!addRows(true))return;
  if((draft.editing>=0||$('#artist').value.trim()||$('#start').value||$('#end').value)&&!addRows(false))return;
  if(!draft.rows.length)return $('#err').textContent='Add at least one set.';
  const links=[...sheet.querySelectorAll('[name=circles]:checked')].map(c=>c.value);
  const key=links.includes(requested)?requested:'';
  const result=await api('publish',{...draft,...data,groups:links});
  authBusy=false;close();draft=null;page='schedule';
  if(await refresh(key,true,result.id))toast('Festival saved.');else toast('Saved. Reopen Festivals when connected.');
}

function swatches(){
  return `<fieldset><legend>Your color</legend><div class="swatches">${colors.map((c,i)=>`<label style="--who:${c}"><input type="radio" name="color" aria-label="Color ${i+1}" value="${c}" ${(user?.color||colors[0])===c?'checked':''}><span>${icon('check')}</span></label>`).join('')}</div></fieldset>`
}
function account(join=false){
  if(user&&!verified)return toast('Reconnect before editing your profile.');
  if(!user){
    modal('account',join?'Plan with your group':'Your festival profile',`<p>${invite?'You have a group invitation. ':''}Create one profile to use on multiple phones and join families or friend groups. Your picks on this device stay separate until you copy them.</p>
    ${btn('register','Create profile','primary full')+btn('login','Sign in with a private code','outline full')}
    <p class="muted">You can also browse and save picks on this device without an account.</p>`);return;
  }
  modal('account','My profile',`<form data-form="profile">${nameField()+swatches()}<button class="primary full">Save changes</button></form>
    ${guest.length?btn('importGuest','Copy '+plural(guest.length)+' from this device to Just me','outline full'):''}
    ${btn('rotate','Replace private sign-in code','subtle full')+btn('logout','Sign out','link full')}`)
}
function nameField(){return `<label>Display name<input name="name" value="${esc(user?.name||'')}" placeholder="Ranger Dave" maxlength="40" required autocomplete="nickname"></label>`}
function registration(){
  modal('register','Create profile',`<form data-form="register">${nameField()+swatches()}<p>We’ll give you a private sign-in code. Save it in your password manager. There’s no email reset.</p><button class="primary full">Create profile</button></form>`)
}
function login(){
  modal('login','Sign in',`<form data-form="login"><label>Private sign-in code<input name="code" required type="password" autocomplete="current-password" autofocus placeholder="Your 7-part private code"></label>
    <p>Use the code you saved when creating your profile. Group invitations go under Groups.</p><button class="primary full">Sign in</button></form>`)
}
function showSecret(code){
  modal('privateCode','Save your sign-in code',`<p>This code opens your profile on another device. Keep it private. Anyone with it can sign in as you.</p><input class="secret" aria-label="Private sign-in code" id="copy" readonly value="${esc(code)}">
    ${btn('copy','Copy private code','outline full')}<p>You’ll only see it here. Save it before continuing. Lost it? While signed in, you can replace it under My profile.</p>${btn('afterLogin','I saved my code','primary full')}`);
  sheet.querySelector('.x').remove()
}
async function comparison(){
  const data=await api('compare?festival='+encodeURIComponent(festival.id));
  if(data.account!==user?.id)throw {status:409,message:'Your account changed. Refresh to continue.'};
  const counts=new Map();
  for(const row of data.counts){
    if(!counts.has(row.act))counts.set(row.act,new Map());
    counts.get(row.act).set(row.id,row.going);
  }
  modal('comparison','Compare groups',`<p>See how many people picked each set in each of your groups. Someone in two groups can count in both.</p>
    <div class="pair">${btn('groups','My groups','outline')}${btn('compare','Refresh','outline')}</div>
    <label class="check"><input type="checkbox" id="shared" ${data.groups.length>1?'checked':''}>Picked in two or more groups</label>
    <div id="comparisons"></div>`);
  const paint=()=>{
    const threshold=$('#shared').checked?2:1;
    const shown=acts.filter(a=>(counts.get(a.id)?.size||0)>=threshold);
    $('#comparisons').innerHTML=shown.length?festival.days.map((d,i)=>{
      const items=shown.filter(a=>a.day===i);
      if(!items.length)return '';
      return `<h3>${esc(d.name)} · ${date(d)}</h3>${items.map(a=>{
        const votes=counts.get(a.id);
        return `<section class="match">${btn('jump',esc(a.name)+icon('arrow',15),'link',a.id)}
        <small>${when(a)} · ${esc(a.stageName)}</small>
        ${data.groups.filter(g=>votes.has(g.id)).map(g=>`<div><span>${esc(g.name)}</span><b>${votes.get(g.id)} of ${g.size}</b></div>`).join('')}</section>`
      }).join('')}`
    }).join(''):`<p>${threshold===2?'No shared sets yet. Uncheck the box to see all group picks.':'No group picks yet. Choose a group and tap a set on the schedule.'}</p>`;
  };
  $('#shared').onchange=paint;paint()
}


function groupsPanel(){
  if(!user)return account(true);
  modal('groups','Your groups',`<p>Choose who sees your picks. Each group has its own plan. Switch groups to see what others are doing.</p>
    ${groups.length?btn('compare',icon('list')+'Compare groups','subtle full'):''}
    <div class="rooms">${[null,...groups].map(g=>btn('switch',icon(g?'group':'user')+`<span>${esc(g?.name||'Just me')}<small>${g?g.kind==='family'?'Family':'Friends':'Private'}</small></span>`+((g?.id||'')===requested?icon('check'):icon('arrow')),'room '+((g?.id||'')===requested?'current':''),g?.id||'')).join('')}</div>
    <div class="pair">${btn('create',icon('plus',16)+'New group','primary')+btn('join','Join a group','outline')}</div>
    ${group?`<h3>${esc(group.name)}</h3>${group.ownerId===user.id?btn('invite',icon('share')+'Invite people','primary full')+btn('revoke','Disable current invite','link full'):''}
    ${btn('importPersonal','Copy my private picks into this group','outline full')}
    ${people.map(p=>`<div class="member">${badge(p)}<span>${esc(p.name)}${p.id===group.ownerId?' · Owner':''}</span>${group.ownerId===user.id&&user.id!==p.id?btn('remove','Remove','link danger push',p.id):''}</div>`).join('')}
    ${group.ownerId===user.id?btn('delete','Delete group','link danger full'):btn('leave','Leave group','link danger full')}`:''}`)
}
function showJoin(){
  if(!user)return account(true);
  modal('join','Join a group',`<form data-form="join"><label>Group invite code<input autocomplete="off" name="code" value="${esc(invite)}" required placeholder="Paste invite code or link"></label>
    <p>Members will see your name, color and picks for this group. Your private selections stay separate.</p><button class="primary full">Join group</button></form>`)
}
function showCreate(){
  modal('create','New group',`<form data-form="create"><label>Group name<input autofocus name="name" placeholder="Golden Gate crew" required maxlength="60"></label>
    <label>Group type<select name="kind"><option value="friends">Friends</option><option value="family">Family</option></select></label>
    <p>You can belong to multiple groups. Invite people after creating this one.</p><button class="primary full">Create group</button></form>`)
}
function confirmAction(name,message,id='',title='Continue?',label='Confirm'){
  modal('confirm',title,`<form data-form="${name}"><p>${esc(message)}</p>${name==='delete'?`<label>Type ${esc(group.name)} to confirm<input required name="confirm"></label>`:''}<button class="primary full">${esc(label)}</button>${btn('close','Cancel','link full')}</form>`,id)
}
function inviteReady({code,expiresAt}){
  const link=location.origin+'/#join='+code;
  modal('invite','Invite to '+group.name,`<p>Anyone with this link can join until ${new Date(expiresAt).toLocaleDateString()}. You can disable it from Groups.</p>
    <input class="secret" id="copy" aria-label="Group link" readonly value="${esc(link)}">${btn('copy','Copy invite link','primary full')}
    <p>Or send the group code</p><code>${esc(code)}</code>${btn('groups','Back to groups','link full')}`)
}
function downloadCalendar(){
  const formatter=new Intl.DateTimeFormat('en-US',{timeZone:festival.timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const stamp=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
  function instant(d,m){
    const local=Date.parse(d+'T00:00:00Z')+60000*m;
    let guess=local;
    for(let i=0;i<4;i++){
      const p=Object.fromEntries(formatter.formatToParts(guess).map(a=>[a.type,a.value]));
      const delta=local-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);
      if(!delta)return stamp(guess);
      guess+=delta;
    }
    throw Error('Check the local time for a daylight saving change.')
  }
  const text=s=>s.replace(/[\\,;]/g,c=>'\\'+c).replace(/[\r\n]+/g,'\\n');
  function foldLine(line){
    let bytes=0,out='';const enc=new TextEncoder();
    for(const c of line){
      const size=enc.encode(c).length;
      if(bytes+size>74){out+='\r\n ';bytes=1}
      out+=c;bytes+=size;
    }
    return out;
  }
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Foggy Bison Herd//Festival schedule//EN','CALSCALE:GREGORIAN'];
  try{
    for(const a of acts.filter(a=>selected(a.id))){
      const d=festival.days[a.day].date;
      lines.push('BEGIN:VEVENT','UID:'+festival.id+'-'+a.id+'@foggy-bison-preview.wiwoodyth.workers.dev','DTSTAMP:'+stamp(Date.now()),
        'DTSTART:'+instant(d,a.start),'DTEND:'+instant(d,a.end),'SUMMARY:'+text(a.name),
        'LOCATION:'+text([a.stageName,festival.venue,festival.city].join(', ')),'DESCRIPTION:'+text(festival.name),'END:VEVENT')
    }
  }catch(e){$('#err').textContent=e.message;return}
  lines.push('END:VCALENDAR','');
  const url=URL.createObjectURL(new Blob([lines.map(foldLine).join('\r\n')],{type:'text/calendar;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Festival-picks.ics';sheet.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}


function sharePlan(){
  const text=[festival.name+' '+festival.year,...festival.days.flatMap((d,i)=>{
    const items=acts.filter(a=>selected(a.id)&&a.day===i);
    return items.length?['',d.name,...items.map(a=>when(a)+' · '+a.name+' ('+a.stageName+')')]:[];
  }),...(festival.version?[]:['',location.origin+'/'])].join('\n');
  modal('plan','Share my picks',`<p>This shares your selected sets. Group members and invitation codes stay private.</p><textarea readonly id="copy" rows="7">${esc(text)}</textarea>${btn('copy','Copy schedule','primary full')+btn('calendar',icon('cal')+'Export calendar (.ics)','outline full')}`)
}
function getInvite(input){
  const value=input.trim();
  return value.includes('#join=')?value.split('#join=').at(-1).split('&')[0]:value;
}
function afterLogin(){
  if(invite)return showJoin();
  if(guest.length)return confirmAction('importGuest',`Copy ${plural(guest.length)} saved on this device into your private schedule? You can also do this later under My profile.`,'','Bring your picks?','Copy to Just me');
  groupsPanel()
}
async function operation(task){
  if(authBusy||changing||inflight)return toast('Wait for the current save to finish.');
  authBusy=true;++revision;sheet.setAttribute('aria-busy','true');
  try{await task()}
  catch(e){
    const err=e.status?e.message:'Connection problem. Please try again.';
    if($('#err'))$('#err').textContent=err;else toast(err);
    if([401,409].includes(e.status)&&user)setTimeout(()=>refresh(requested,true),30)
  }finally{authBusy=false;sheet.removeAttribute('aria-busy')}
}
async function submit(action,data){
  if(action==='publish')return operation(()=>saveProgram(data));
  if(action==='filters'){genre=data.genre;popular=!!data.popular;focus=data.focus||'';close();render();return}
  await operation(async()=>{
    let result,key=requested;
    const gid=group?.id||'';
    const queued=!!user&&Object.keys(queue()).length;
    if(queued&&['leave','delete','logout','join','create'].includes(action))throw {status:400,message:'Reconnect and finish syncing picks before leaving this schedule.'};
    if(['register','login','profile','logout','rotate'].includes(action)){
      result=await api(action,data);
      if(action==='logout'){clearSession();verified=true;online=true;close();render();return}
      if(['register','login'].includes(action)){key='';user=result.user;people=[user];picks={};group=null;groups=[];personal=[]}
    }else if(action==='create'||action==='join'){
      if(action==='join')data.code=getInvite(data.code);
      result=await api(action,data);key=result.group.id;invite='';page='schedule';resetFilters()
    }else if(action==='importPersonal'||action==='importGuest'){
      const target=action==='importPersonal'?gid:'';
      if(action==='importPersonal'&&!target)throw {status:400,message:'Open a group first.'};
      await api('import',{festival:festival.id,group:target,acts:action==='importPersonal'?personal:guest})
    }else{
      result=await api(action,{...data,group:gid,member:modalValue});
      if(action==='invite')return inviteReady(result);
      if(action==='leave'||action==='delete'){storage.put('own.'+scope(),null);key='';group=null;people=[user];picks={};requested='';resetFilters()}
    }
    authBusy=false;
    const done=await refresh(key,true);
    if(result?.code)return showSecret(result.code);
    if(!done){close();render();toast('Saved. Reconnect to reload this schedule.');return}
    if(action==='login')return afterLogin();
    if(['remove','revoke','create'].includes(action)){groupsPanel();if(action==='revoke')$('#err').textContent='The previous invitation is disabled.';return}
    close();toast(({profile:'Profile saved',join:'Joined '+group?.name,leave:'You left the group',delete:'Group deleted',importGuest:'Copied to Just me',importPersonal:'Copied to '+group?.name})[action]||'Saved')
  })
}
sheet.addEventListener('submit',e=>{e.preventDefault();submit(e.target.dataset.form,Object.fromEntries(new FormData(e.target)))});
async function handle(action,v,node){
  if(authBusy)return;
  if(changing&&['account','groups','switch','login','register','create','join'].includes(action))return toast('Loading your schedule…');
  switch(action){
    case 'close':return close();
    case 'schedule':case 'picks':close();page=action;render();window.scrollTo(0,0);return;
    case 'day':day=festival.days[Number(v)];render();return;
    case 'layout':layout=v;storage.put('layout',v);render();return;
    case 'pan':{const t=$('.timeline');t.scrollLeft=t.scrollLeft>t.scrollWidth-t.clientWidth-4?0:t.scrollLeft+t.clientWidth-40;return}
    case 'search':return search();
    case 'set':return showSet(v);
    case 'jump':return jump(v);
    case 'person':focus=focus===v?'':v;render();return;
    case 'filters':return filterSheet();
    case 'reset':resetFilters();close();render();return;
    case 'pick':
      pick(v);
      if(activeModal==='search'){node.classList.toggle('marked',selected(v));node.setAttribute('aria-pressed',String(selected(v)))}
      return;
    case 'account':return account();
    case 'login':return login();
    case 'register':return registration();
    case 'afterLogin':return afterLogin();
    case 'logout':return submit('logout',{});
    case 'rotate':return confirmAction('rotate','Your old code will stop working and all other devices will sign out. Save the replacement before closing.','','Replace sign-in code?','Replace code');
    case 'compare':return operation(comparison);
    case 'groups':return groupsPanel();
    case 'create':return showCreate();
    case 'join':return showJoin();
    case 'invite':return confirmAction('invite','Creating a link replaces any previous invitation. Anyone with the new link can join for seven days.','','Invite people','Create invite link');
    case 'revoke':return confirmAction('revoke','Existing members will stay in the group. The old invite link will no longer work.','','Disable invitation?','Disable link');
    case 'remove':return confirmAction('remove','This removes '+people.find(p=>p.id===v)?.name+' and their picks from this group across every festival. It also disables the current invite link.',v,'Remove member?','Remove');
    case 'leave':return confirmAction('leave','Your picks for this group will be removed across all festivals. Private picks will stay.','','Leave '+group.name+'?','Leave group');
    case 'delete':return confirmAction('delete','This permanently removes all members and group picks across every festival. Private picks will stay.','','Delete group?','Delete group');
    case 'switch':
      if(inflight||Object.keys(queue()).length)return $('#err').textContent='Finish syncing before switching schedules.';
      if(v===requested)return close();
      close();if(await refresh(v,true)){page='schedule';resetFilters();render()}return;
    case 'importGuest':return confirmAction('importGuest','Copy this device’s guest picks to your private schedule? Existing picks will stay.','','Copy device picks?','Copy to Just me');
    case 'importPersonal':return operation(async()=>{
      const snap=await fetchState('');if(snap.user?.id!==user.id)throw {status:409,message:'Sign in again.'};
      personal=snap.picks[user.id]||[];
      if(!personal.length){$('#err').textContent='No private picks for this festival yet.';return}
      confirmAction('importPersonal',`Add ${plural(personal.length)} from Just me to ${group.name}? Members will see them. Future changes stay separate.`,'','Share private picks?','Copy picks')
    });
    case 'copy':
      try{await navigator.clipboard.writeText($('#copy').value);node.textContent='Copied!'}
      catch{$('#copy').select();$('#err').textContent='Select and copy the highlighted text.'}return;
    case 'refresh':return refresh(requested,true);
    case 'calendar':return downloadCalendar();
    case 'share':return sharePlan();
    case 'festival':
      if(user&&online&&!inflight&&!changing)await refresh(requested,true);
      return showEvents();
    case 'newEvent':return beginEvent(false);
    case 'editEvent':return beginEvent(true);
    case 'addSet':return addRows(false);
    case 'batch':return addRows(true);
    case 'editSet':return editSet(+v);
    case 'cancelSet':return editSet(-1);
    case 'removeSet':
      if(draft.rows[+v].id&&!confirm('Remove this set from the schedule? Its picks will no longer appear.'))return;
      draft.rows.splice(+v,1);editSet(-1);return drawRows();
    case 'festivalSelect':
      if(v===festival.id)return close();
      if(inflight||Object.keys(queue()).length)return $('#err').textContent='Finish syncing first.';
      const item=events.find(f=>f.id===v);
      const target=item&&!item.links.includes(requested)?'':requested;
      if(!online&&user)return $('#err').textContent='Reconnect to switch festivals.';
      close();page='schedule';resetFilters();
      if(!user){useEvent(FESTIVALS.find(f=>f.id===v));render();return}
      return refresh(target,true,v);
    case 'map':return showMap();
    case 'zoom':{
      const box=$('.mapbox'),old=zoom;zoom=Math.max(1,Math.min(5,zoom+Number(v)*.5));
      const x=box.scrollLeft+box.clientWidth/2,y=box.scrollTop+box.clientHeight/2;
      box.querySelector('img').style.width=zoom*100+'%';box.scrollLeft=x*zoom/old-box.clientWidth/2;box.scrollTop=y*zoom/old-box.clientHeight/2;
      $('output').textContent=zoom*100+'%';return
    }
  }
}
let held=null,suppressUntil=0;
document.addEventListener('pointerdown',e=>{
  const a=e.target.closest('.act');held=a&&e.isPrimary&&e.button===0?{id:a.dataset.id,x:e.clientX,y:e.clientY,start:performance.now(),pointer:e.pointerId}:null
});
document.addEventListener('pointermove',e=>{if(held&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>10)held=null});
document.addEventListener('pointercancel',()=>held=null);
document.addEventListener('pointerup',e=>{
  const hold=held;held=null;
  if(hold&&e.pointerId===hold.pointer&&performance.now()-hold.start>460){
    suppressUntil=performance.now()+380;showSet(hold.id)
  }
});
document.addEventListener('contextmenu',e=>{
  const b=e.target.closest('.act');if(!b)return;
  e.preventDefault();if(!held&&performance.now()>suppressUntil)showSet(b.dataset.id)
});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b||performance.now()<suppressUntil)return;
  handle(b.dataset.do,b.dataset.v,b)
});
document.addEventListener('keydown',e=>{
  if(e.target.matches('.act')&&e.key==='Enter'){e.preventDefault();showSet(e.target.dataset.id)}
});
window.addEventListener('offline',()=>{online=false;status()});
window.addEventListener('online',()=>refresh());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
window.addEventListener('storage',e=>{
  if(e.key==='herd2.guest.'+festival.id&&!user){guest=storage.get('guest.'+festival.id,[]);render()}
  if(e.key==='herd2.last'&&storage.get('last')?.id!==user?.id)refresh()
});
setInterval(()=>{if(document.hidden||!navigator.onLine||held||changing||authBusy)return;if(group||festival.version||!online||user&&Object.keys(queue()).length)refresh()},15000);
async function boot(){
  invite=location.hash.startsWith('#join=')?getInvite(location.hash):'';
  if(location.hash)history.replaceState(null,'',location.pathname);
  title();render();
  let lastRoom='';
  try{const last=JSON.parse(sessionStorage.getItem('herd.room'));if(last?.id===storage.get('last')?.id&&!invite)lastRoom=last?.group||''}catch{}
  const available=await refresh(lastRoom,true,invite?FESTIVALS[0].id:storage.get('event',festival.id));
  if(!available&&!verified){
    opening=false;
    const prev=storage.get('last');
    const last=storage.get('offlineProgram');
    if(prev&&last?.id===prev.id&&last.festival?.id===storage.get('event'))useEvent(last.festival);
    if(prev&&prev.id){user={id:prev.id,name:'Offline',color:colors[0]};picks[user.id]=storage.get('own.'+scope(),[]);overlay();render()}
    status()
  }
  if(invite)showJoin();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
}
boot();
