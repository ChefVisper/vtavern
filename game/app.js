import {writeScene,continueText} from './writing.js';
import {capture,changes,visibleChanges} from './changes.js';
import {traitEditor} from './director-ui.js';
import {traitRows,meaning} from './traits.js';
import {live,visibleToUser,readerLog,visibleLog} from './perspective.js';
import {outfit} from './appearance.js';
import {directorEditor,characterEditor,loadDirector} from './director-ui.js';
import {weather} from './life.js';
import {allocation} from './schedule.js';
import {bearings,clock,setTime,turnTo,identity,mainId} from './scene.js';
import {changeLine,replaceMessage} from './journal.js';
import {formatPart} from './roleplay.js';
import {saveConnection,forgetConnection,readConnection} from './connection.js';
import {wardrobe,wireWardrobe,itemSprite} from './wardrobe.js';
import {cuts,cutOf,dyeOf} from './styles.js';
import {paperDoll} from './actors.js';
import {visibleSlot} from './appearance.js';
import {Archive,originals} from './archive.js';
import {menuContents} from './menu.js';
import {durations,distances,distanceLabel,namedAction,saveAction} from './actions.js';
import {sessions,activityState,endActivity,reconcile} from './interactions.js';
import {generateDefinition,generateCharacter} from './definitions.js';
import {rules,compactRules} from './prompt.js';
import {parameters,replyStyles,optionsFrom,prepare,sceneTemplate} from './generation.js';
import {zones,enclosure,putTag,removeTag,zoneAt} from './rooms.js';
import {objectActions} from './objects.js';
import {Timeline} from './history.js';
import {blueprint,construct,footprints} from './build.js';
import {categories} from './house.js';
import {visionSettings,sees} from './vision.js';
import {profile as modelProfile,efforts} from './model-settings.js';
import {providers,modelMetadata,listModels,configured,errorMessage} from './providers.js';
import {playerOf,newWorld,nodes,locationName,distance,local,objects,occupant,tile,SIZE,person,tiers,modes,slots,dimensions,relation} from './world.js';
import {advance,act,teleport,control,removeActor,maxAP,remaining,range,travel,addEffect,walkable,pathTo,fold} from './engine.js';
import {viewport} from './view.js';
import {icon} from './icons.js';
import {texture,colors,portrait} from './art.js';
import {defaults,choose,fill,endpoint,perception} from './ai.js';

let director=loadDirector(),studio;
const traces=[];
const activeDirector=()=>director.version===2?director:null;
const $=sel=>document.querySelector(sel), panel=$('#panel'), message=$('#message'), target=$('#target');
const writer=$('#writer');
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const lobby=$('#lobby'),archive=new Archive(localStorage);
let selected=localStorage.getItem('vtavern:world')||'inn',editing=false,slot,scope='',placing=null;
const globalDefault='vtavern:global-default:1';
const currentKey='vtavern:world';
let state=newWorld(), config={...defaults}, busy=false, controller, toastId, building=false, brush='wall', tagging=false;
const generationKey='vtavern:generation:1',lastRequests=new Map();
let saveFailed=false;
let storageWarning='';
try{Object.assign(config,await readConnection()||{})}
catch{storageWarning='Could not read the saved connection. Check browser storage.'}
try{config.generation=optionsFrom(JSON.parse(localStorage.getItem(generationKey))||{})}
catch{config.generation={}}
const player=()=>playerOf(state);
const livePlay=()=>!editing&&live(state);
const shownCast=()=>local(state).filter(a=>!livePlay()||visibleToUser(state,a));
function timeline(){
  let store;
  try{store=sessionStorage}catch{}
  return new Timeline(state,store,scope);
}
let historyLog;
function draft(value){
  try{
    const k='vtavern:draft:'+scope+':'+state.controlled+(writer.value?':user:'+writer.value:'');
    if(value===undefined)message.value=sessionStorage.getItem(k)||'';
    else sessionStorage.setItem(k,value);
  }catch{if(value===undefined)message.value=''}
}
writer.onchange=()=>{draft();message.placeholder=writer.value?'Write a scene as User…':'Act or “speak”…'};
message.oninput=()=>draft(message.value);
const face=(a,showGear=true)=>'<img data-id="'+a.id+'" class="avatar" style="--tone:'+colors[a.look]+'" src="'+portrait(a.look,showGear?a:null,state.catalog.clothes)+'" alt="'+esc(a.name)+'">';
const btn=(doit,html,cls='',title='')=>'<button type="button" data-do="'+doit+'" class="'+cls+'" title="'+esc(title)+'">'+html+'</button>';
const options=(pairs,selected)=>pairs.map(([id,name])=>'<option value="'+esc(id)+'" '+(String(id)===String(selected)?'selected':'')+'>'+esc(name)+'</option>').join('');
const field=(label,name,v='',type='text',max=80)=>'<label>'+label+'<input name="'+name+'" type="'+type+'" maxlength="'+max+'" value="'+esc(v)+'"></label>';
const check=(label,name,v)=>'<label class="check wide"><input type="checkbox" name="'+name+'" '+(v?'checked':'')+'>'+label+'</label>';
const area=(label,name,v,rows=4)=>'<label class="wide">'+label+'<textarea rows="'+rows+'" name="'+name+'" maxlength="4000">'+esc(v)+'</textarea></label>';
const select=(label,name,pairs,val)=>'<label>'+label+'<select name="'+name+'">'+options(pairs,val)+'</select></label>';
const submit=(label='Save')=>'<button class="primary" type="submit">'+icon('Check')+label+'</button>';
const row=html=>'<div class="row">'+html+'</div>';
const sub=html=>'<p>'+html+'</p>';
const list=html=>'<div class="list">'+html+'</div>';
for(const i of document.querySelectorAll('[data-icon]'))i.outerHTML=icon(i.dataset.icon,19);
for(const b of document.querySelectorAll('button')){const label=b.title||b.textContent.trim();if(label)b.setAttribute('aria-label',label)}
let shape='one',rotation=0,pin=null;
const view=viewport($('#board'),()=>state,tap,()=>!!placing,buildPreview);
function toast(text){
  const box=$('#toast');box.style.translate='';box.hidden=false;box.textContent=text;clearTimeout(toastId);
  toastId=setTimeout(()=>box.hidden=true,3000);
}
const notice=$('#toast');
let swipe;
notice.onpointerdown=e=>{
  swipe=e.clientX;notice.setPointerCapture(e.pointerId);
};
notice.onpointermove=e=>{
  if(swipe!=null)notice.style.translate=(e.clientX-swipe)+'px';
};
notice.onpointerup=e=>{
  const distance=Math.abs(e.clientX-swipe);
  if(swipe!=null&&(distance>32||distance<6))notice.hidden=true;
  swipe=null;notice.style.translate='';
};
notice.onpointercancel=()=>{swipe=null;notice.style.translate=''};
function save(kind,input){
  reconcile(state);
  historyLog.save(state,kind,input);
  try{
    if(editing)archive.saveDesign(selected,state);
    else archive.save(slot,state);
    saveFailed=false;
  }
  catch{saveFailed=true;toast('Unable to save. Check browser storage.')}
  $('#saved').innerHTML=saveFailed?icon('CircleAlert',16)+' Save failed':icon('CloudCheck',17)+' Saved';
}
function dialog(title,symbol,content,tabs=''){
  panel.innerHTML='<div class="dhead">'+icon(symbol,20)+'<strong>'+esc(title)+'</strong>'+btn('close',icon('X'),'','Close')+'</div>'+tabs+'<div class="content">'+content+'<div class="error" role="status"></div></div>';
  if(!panel.open)panel.showModal();
  panel.querySelector('.content').scrollTop=0;
}
function form(title,symbol,html,callback,label='Save'){
  dialog(title,symbol,'<form>'+html+'<hr>'+row(submit(label)+btn('close','Cancel'))+'</form>');
  $('#panel form').onsubmit=async e=>{
    e.preventDefault();
    try{await callback(Object.fromEntries(new FormData(e.currentTarget)))}
    catch(err){$('.error').textContent=err.message}
  };
}
function logRows(entries,editable=false){
  let turn=0;
  const rows=[];
  for(const e of entries){
    const last=rows.at(-1);
    if(e.kind!=='thought'&&last?.parts[0].kind!=='thought'&&e.from&&last?.turn===e.turn&&last.from===e.from&&last.parts[0].batch===e.batch)last.parts.push(e);
    else rows.push({from:e.from,turn:e.turn,parts:[e]});
  }
  return rows.map(e=>{
    const stamp=e.parts[0].time?' · '+esc(e.parts[0].time):'';
    const divider=turn!==e.turn?'<div class="divider">Turn '+e.turn+stamp+'</div>':'';
    turn=e.turn;
    const edit=editable&&e.parts[0].kind!=='thought'?btn('editLog:'+e.parts.map(t=>t.id).join(','),icon('Pencil',14),'editLog','Edit or delete message'):'';
    const a=state.people[e.from];
    if(!a&&e.from)return divider+'<div class="ambient">'+esc(e.parts[0].name||'Former resident')+' · '+e.parts.map(t=>esc(formatPart(t))).join(' ')+edit+'</div>';
    if(!a)return divider+'<div class="ambient">'+icon('Wind',17)+'<span>'+esc(e.parts[0].text)+'</span>'+edit+'</div>';
    const prose=e.parts.map(t=>{
      if(t.kind==='intent')return '<span class="narration">'+esc(t.text)+'</span>';
      if(t.kind==='thought')return '<span class="privateLine">Thought · '+esc(t.text)+'</span>';
      const style=t.kind==='say'?'spoken':t.kind==='act'?'narration':'cue';
      return '<span class="'+style+'">'+esc(formatPart(t))+'</span>';
    }).join(' ');
    return divider+'<div class="line" style="--tone:'+colors[a.look]+'">'+face(a,false)+'<div><b>'+(e.parts[0].author?'User · ':'')+esc(identity(state,a))+'</b>'+prose+'</div>'+edit+'</div>';
  }).join('');
}
let focusedActivity='';
function render(){
  const p=player(),cast=shownCast(),now=clock(state);
  $('#mini .nodes').innerHTML=nodes(state).map((r,i)=>'<span class="'+(i===state.node?'here':'')+'" title="'+esc(r.name)+'">'+icon(r.icon,12)+'</span>').join('');
  $('#place').innerHTML='<strong>'+icon('MapPin',17)+esc(locationName(state,p))+'</strong><small>'+icon('Crosshair',13)+p.x+', '+p.y+' &nbsp;·&nbsp; '+icon('Footprints',13)+remaining(p,state)+' AP'+(p.id==='p'?'':' · '+esc(p.name))+'</small>';
  if(editing)$('#place').innerHTML='<strong>'+icon('MapPin',17)+esc(nodes(state)[state.node].name)+'</strong><small>Start as '+esc(p.name)+'</small>';
  const activity=activityState(state,p),hud=$('#activity');
  const visible=activity&&['active','approaching'].includes(activity.status);
  hud.hidden=!visible||building;
  const focus=visible&&activity.status==='active'?[scope,p.id,activity.with].join(':'):'';
  if(focus&&activity.with!=='self'&&focus!==focusedActivity)view.framePair(p,state.people[activity.with]);
  focusedActivity=focus;
  if(visible){
    const count=activity.turns;
    const info=count?count+' turn'+(count===1?'':'s'):'Approaching';
    const other=state.people[activity.with],countActive=sessions(state,p).length;
    hud.innerHTML='<div><strong>'+esc(activity.name)+'</strong><small>'+esc(other?.name||'Self')+' · '+info+'</small></div>'+
      btn(countActive>1?'ongoing':'endActivity',countActive>1?countActive+' active':icon('Square',13)+(count?' End':' Cancel'),'','Manage actions');
    hud.querySelector('button').disabled=busy;
  }
  $('#turn').innerHTML='<strong>Turn '+state.turn+'</strong><small>'+icon(['Night','Evening'].includes(now.period)?'Moon':'Sun',14)+now.time+'</small>';
  $('#turn').title='Day '+now.day+' · '+now.period+' · Adjust time';
  const cycle=cast.slice(cast.indexOf(p)).concat(cast.slice(0,cast.indexOf(p)));
  $('#strip').innerHTML=cycle.map(a=>btn('person:'+a.id,face(a),'',identity(state,a))).join(icon('ChevronRight',13));
  $('#end').innerHTML=busy?icon('Square',15)+' Stop':'End turn'+icon('SkipForward',17);
  $('#end').setAttribute('aria-label',$('#end').textContent);
  const writing=writer.value;
  writer.innerHTML=options([['','Play · '+identity(state,p)],...cast.map(a=>[a.id,'User · '+identity(state,a)])],writing);
  if(writing!==writer.value)writer.onchange();
  const old=target.value;
  target.innerHTML=options([['','Everyone'],...cast.filter(a=>a!==p).map(a=>[a.id,identity(state,a)])],old);
  const status=activeDirector()?'V2 · '+director.mode+(director.on.weather?' · '+weather(state,director):''):'AI ready';
  $('#mode').textContent=configured(config)?status:'Set up AI';
  const rows=activeDirector()?.on.thoughts?readerLog(state):visibleLog(state),log=$('#log'),logKey=JSON.stringify([rows,state.order.map(id=>identity(state,state.people[id]))]);
  if(logKey!==render.lastLog){
    render.lastLog=logKey;log.innerHTML=logRows(rows,true);log.scrollTop=log.scrollHeight;
  }
  $('[data-do="grid"]').classList.toggle('active',state.options.grid);
  for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.do===(building?'build':'map'));
  const unsaved=state.discoveries?.some(o=>!namedAction(state,o.name));
  $('nav [data-do=book]').classList.toggle('hasDraft',!!unsaved);
  for(const b of document.querySelectorAll('#chat button'))b.disabled=busy||building||!range(p,state);
  message.disabled=busy||building||!range(p,state);
  $('#end').disabled=building;
  $('#end').title='End turn (Space)';
  $('[data-do=continue]').hidden=busy||building||!p.plan||!remaining(p,state);
  for(const b of document.querySelectorAll('[data-do=back]'))b.disabled=busy||!historyLog.at;
  for(const b of document.querySelectorAll('[data-do=forward]'))b.disabled=busy||historyLog.at===historyLog.frames.length-1;
  $('[data-do=retry]').disabled=busy||building||!historyLog.canRetry;
  $('[data-do=notes]').classList.toggle('active',!!state.direction);
  if(building)$('[data-do=undo]').disabled=historyLog.current.kind!=='build'||!historyLog.at;
  view.refresh(building);
}
function commit(kind,input){save(kind,input);render()}
function restore(i){
  if(busy||!historyLog.frames[i])return;
  const old=state;pin=null;
  traces.length=0;
  cancelPlacement();state=historyLog.jump(state,i);
  if(state.controlled!==old.controlled){writer.value='';draft();target.value='';view.center()}
  if(state.node!==old.node)view.reset();
  save();render();view.follow();
}
async function turn(input={},retry=false){
  if(busy||building||panel.open||editing||!lobby.hidden)return;
  if(placing)return toast('Choose a tile or cancel placement first.');
  const before=(state.discoveries||[]).length;
  if(input.text||input.action){
    if(input.text)input.infer=true;
    const p=player(),x=p.x;
    if(!range(p,state))return toast('End your turn until awake.');
    if(!act(state,input,activeDirector())){
      commit('action');return toast('No usable route or interaction here.');
    }
    if(x!==p.x&&(p.x===0&&travel(state,state.node-1,true)||p.x===SIZE-1&&travel(state,state.node+1,true)))view.center();
    if(input.text){message.value='';draft('')}
    commit(input.text?'message':'action',input);view.follow();
    if((state.discoveries||[]).length>before)toast('New draft · Catalog → Actions');
    else if(input.action==='interact'&&p.lastActivity?.turn===state.turn&&p.lastActivity.status==='completed'&&!p.plan)
      toast(p.lastActivity.name+' · '+state.people[p.lastActivity.with].name+' · Completed');
    else if(!input.text&&p.plan&&!remaining(p,state))toast('Out of AP. End turn, then continue the route.');
    return;
  }
  if(!configured(config))return dialog('AI setup required','Settings',sub('Choose a provider and model to advance the turn. Your current actions are saved.')+row(btn('settings','Open settings','primary')));
  const next=retry?historyLog.retry(state):structuredClone(state);
  if(!next)return;
  controller=new AbortController();busy=true;render();
  const signal=controller.signal;
  let generated=false,deferred=false;
  const c=activeDirector(),reserve=c?allocation(c,()=>{deferred=true}):null;
  const inspecting=!livePlay()&&c?.flags.inspector,turnRecords=new Map();
  const collect=(a,fields)=>{
    if(!inspecting)return;
    const entry=turnRecords.get(a.id)||{turn:next.turn,name:a.name};
    turnRecords.set(a.id,Object.assign(entry,fields));
  };
  try{
    const startEvent=next.sequence;
    const waitNotice=await advance(next,{target:target.value},async(s,a,asked,check)=>{
      $('#mode').textContent=livePlay()?'Thinking…':identity(s,a)+' is thinking…';
      const response=await choose({...config,director:c,reserve,received:inspecting?data=>collect(a,data):null,inspect:payload=>{
        const {body,tokens,output,limit,trimmed,corrected}=payload;
        collect(a,payload);
        if(!livePlay()&&(!c||inspecting))lastRequests.set(scope,{body,tokens,output,limit,trimmed,corrected,name:a.name,turn:s.turn});
      }},s,a,asked,check,signal);
      generated=true;return response;
    },c,inspecting?collect:null);
    if(!signal.aborted){
      if(deferred)toast('Turn token cap reached. Waiting requests preserved.');
      else if(waitNotice)toast(waitNotice);
      else if(c&&generated&&!visibleLog(next).some(e=>e.id>startEvent&&e.from&&e.from!==next.controlled))
        toast('AI turn complete · No visible or audible response.');
      if(inspecting){
        traces.unshift(...[...turnRecords.values()].slice(0,16));traces.splice(16);
      }
      if(generated&&(!c||c.on.world))delete next.direction;
      state=next;
      save(retry?'retry':'round');view.follow();
      if((state.discoveries||[]).length>before)toast('New draft · Catalog → Actions');
    }
  }catch(err){
    if(signal.aborted)toast('Turn cancelled.');
    else{controller.abort();dialog('AI turn failed','CircleAlert','<p class="alertBox">'+esc(errorMessage(err))+'</p>'+
      sub('The turn and clock are unchanged. Trying again sends a new request.')+
      row(btn('retryFailed:'+(retry?'retry':'turn'),icon('RefreshCw',15)+' Try again','primary')+btn('settings','Settings')))}
  }
  finally{busy=false;render()}
}
function tap(q,touch=false){
  if(busy)return;
  const {x,y}=q,t=tile(state,x,y),a=occupant(state,x,y),p=player();
  if(!t)return toast('Open the mini map to travel.');
  if(livePlay()&&!sees(state,p,{x,y,node:p.node}))return toast('Outside your field of view.');
  if(placing)return positionAt(x,y);
  if(building){
    if(tagging)return labelRoom(x,y);
    if((touch||pin)&&(!pin||pin.x!==x||pin.y!==y)){pin=q;view.draw();return}
    return placeBrush(q);
  }
  if(a&&visibleToUser(state,a))return profile(a.id);
  if(editing)return toast('Use Build to place objects or Characters to set starting positions.');
  if(!range(p,state))return toast('End your turn until awake.');
  const actions=objectActions(t);
  if(actions.length){
    dialog(objects[t.obj],['open','door'].includes(t.obj)?'DoorOpen':'Hand',
      sub('Walk into reach for 1 AP per tile. Using the object costs 0 AP.')+
      row(actions.map(([verb,label],i)=>btn('use:'+x+':'+y+':'+verb,label,i?'':'primary')).join('')));
    return;
  }
  if(!walkable(state,x,y,p))return toast(objects[t.obj]+' · Occupied tile.');
  if(!pathTo(state,p,q))return toast('No clear path.');
  turn({action:'walk',x,y});
}
function labelRoom(x,y){
  let room;
  try{enclosure(state,x,y);room=zoneAt(state,{x,y})}
  catch(err){return toast(err.message)}
  const custom=room&&!room.builtin;
  form('Label room','MapPin',row(field('Room name','name',room?.name,'text',48))+
    row(area('Description and activities','description',room?.description,4))+
    sub('Characters can use the name and description to find this room. A door always separates rooms, even when open.')+
    (custom?row(btn('untag:'+room.x+':'+room.y,'Remove label','danger')):''),d=>{
      putTag(state,x,y,d.name,d.description);panel.close();commit('build');
    });
  $('[name=description]').maxLength=500;
}
function buildPreview(hover){
  if(!building||tagging||!$('#buildStatus'))return null;
  const q=pin||hover;
  const plan=q?blueprint(state,q.x,q.y,brush,shape,rotation):null;
  const status=$('#buildStatus'),button=$('[data-do=applyBuild]');
  const text=plan?.error||(q?q.x+', '+q.y+' · '+plan.cells.length+' tile'+(plan.cells.length===1?'':'s'):'Tap to preview');
  if(text!==status.textContent)status.textContent=text;
  status.classList.toggle('blocked',!!plan?.error);
  button.hidden=!pin;button.disabled=!!plan?.error;
  return plan;
}
function placeBrush(q){
  if(!q||!building||tagging)return;
  const {error}=construct(state,q.x,q.y,brush,shape,rotation);
  if(error)return toast(error);
  pin=null;commit('build');
}
function brushOptions(){
  const box=$('#brushOptions');
  box.hidden=tagging;
  if(tagging)return;
  const sizes=footprints(brush);
  box.innerHTML='<select aria-label="Footprint" name="footprint">'+options(sizes,shape)+'</select>'+
    btn('rotateBuild',icon('RotateCcw',17),'','Rotate left (R)')+
    '<small id="buildStatus" role="status"></small>'+btn('applyBuild',icon('Check',16)+(brush==='erase'?' Erase':' Place'),'placeButton');
  const update=()=>$('[data-do=rotateBuild]').disabled=shape==='one'||shape==='square'||shape==='patch';
  $('[name=footprint]').onchange=e=>{shape=e.target.value;rotation=0;update();e.target.blur();view.draw()};
  update();
}
let category='Structure';
function build(active){
  building=active;pin=null;shape='one';rotation=0;if(!active)tagging=false;
  const bar=$('#buildbar');bar.hidden=!active;
  if(active){
    bar.innerHTML='<div class="build-head">'+select('','category',Object.keys(categories).map(k=>[k,k]),category)+
      btn('tag',icon('MapPin',16)+' Label',tagging?'active':'','Label room')+
      btn('brush:erase',icon('Eraser'),!tagging&&brush==='erase'?'active':'','Erase')+
      btn('undo',icon('Undo2'),'','Undo')+btn('done',icon('Check')+' Done','primary')+
      '</div><div class="build-items">'+Object.entries(categories[category]).map(([id,name])=>btn('brush:'+id,
        '<img alt="" src="'+texture(id).toDataURL()+'">'+name,!tagging&&brush===id?'active':'')).join('')+'</div><div id="brushOptions"></div>';
    brushOptions();
    $('[name=category]').setAttribute('aria-label','Build category');
    $('[name=category]').onchange=e=>{
      tagging=false;category=e.target.value;brush=Object.keys(categories[category])[0];build(true);
    };
  }
  render();
}
function showMenu(id=selected){
  if(lobby.hidden&&scope){
    save();
    if(saveFailed)return;
  }
  panel.close();
  building=false;tagging=false;cancelPlacement();$('#buildbar').hidden=true;
  document.body.className='lobby';lobby.hidden=false;
  selected=menuContents(lobby,archive,id,{esc,btn});
  try{localStorage.setItem(currentKey,selected)}catch{}
}
function enter(data,design=false,hideMenu=true){
  traces.length=0;
  state=data.state;slot=data.slot;
  state.options.allowControl=localStorage.getItem('vtavern:allowControl')==='1';
  state.options.clothing=localStorage.getItem('vtavern:clothing')||'light';
  state.options.rp=design?'omniscient':localStorage.getItem('vtavern:rp')||state.options.rp||'omniscient';
  for(const e of state.log)if(e.from&&!e.audience)e.audience=state.order.filter(id=>id===state.controlled||state.people[id].memory.some(m=>m.id===e.id));
  $('#toast').hidden=true;
  editing=design;scope=design?'design-'+selected:slot.id;
  historyLog=timeline();
  target.value='';writer.value='';draft();panel.close();
  $('main').className='';building=false;tagging=false;cancelPlacement();$('#buildbar').hidden=true;
  if(hideMenu){
    document.body.className=editing?'design':'';
    lobby.hidden=true;
    $('#designDock strong').textContent='Editing · '+(state.title||originals[selected]);
    $('#saved').title=editing?'Editing starting world':slot.name;
    view.reset();render();
    $('#saved').innerHTML=icon('CloudCheck',17)+' Saved';
  }
}
function startGame(){
  const saves=archive.list(selected);
  let n=saves.length+1;
  while(saves.some(save=>save.name==='Story '+n))n++;
  form('New game','BookOpen',sub('Start at turn one with the current world design. Your other saves will stay as they are.')+
    row(field('Save name','saveName','Story '+n,'text',48)),d=>enter(archive.start(selected,d.saveName)),'Start game');
  $('[name=saveName]').select();
}
function newWorldDialog(){
  form('Create world','MapPinned',row(field('World name','title','','text',48))+
    row(select('Starting layout','base',[['blank','Empty meadow · 64 × 64'],['home','Willow House · Original layout'],['inn','Ember Inn · Three regions']],'blank'))+
    row(area('Opening scene (optional)','opening','',3))+
    sub('Choose Build, Characters or Catalog on the main menu to customize the starting world.'),d=>{
      const id=archive.create(d.title,d.base,d.opening);showMenu(id);
    },'Create world');
  $('[name=opening]').maxLength=1600;
}
function designMode(section){
  enter({state:archive.design(selected),slot:null},true,section!=='settings');
  if(section==='settings')return settingsDialog();
  if(section==='build')return build(true);
  if(section==='characters')return castDialog();
  if(section==='catalog')return catalog();
  if(section==='story')return notesDialog();
}
function cancelPlacement(){
  placing=null;$('#placement').hidden=true;
}
function placeActor(id){
  const a=state.people[id];
  panel.close();placing=id;$('main').classList.remove('expanded');
  const banner=$('#placement');
  banner.innerHTML=icon('Crosshair',17)+'<span>Choose a tile for '+esc(identity(state,a))+'</span>'+btn('cancelPlacement',icon('X',16),'','Cancel placement');
  banner.hidden=false;
}
function positionAt(x,y){
  const id=placing;
  if(!teleport(state,id,x,y))return toast('Choose a free tile, seat or bed.');
  cancelPlacement();commit(editing?'build':'teleport');
  if(id===state.controlled)view.follow();
  toast('Placed '+identity(state,state.people[id])+' · '+x+', '+y);
}
function designRegion(n){
  if(!nodes(state)[n])return;
  state.node=n;panel.close();view.reset();render();
}
function facingIcon(k,size=18){
  const angle=Object.keys(bearings).indexOf(k)*45-90;
  return '<span class="bearing" style="transform:rotate('+angle+'deg)">'+icon('ArrowRight',size)+'</span>';
}
function compass(id){
  const a=state.people[id];
  const directions=['NW','N','NE','W','','E','SW','S','SE'];
  dialog('Face direction','Crosshair',row(face(a)+'<div><strong>'+esc(identity(state,a))+'</strong><br><small>Facing '+bearings[a.facing][2]+' · 0 AP</small></div>')+
    '<div class="compass">'+directions.map(k=>k?btn('faceDir:'+id+':'+k,facingIcon(k,21)+k,k===a.facing?'active':'',bearings[k][2]):face(a)).join('')+'</div>'+
    sub('North is up. Each step turns you toward its direction. Settings → Vision adjusts the forward cone and all-around awareness. Hearing is independent.')+row(btn('person:'+id,'Back to character')));
}
function changesPanel(){
  const rows=visibleChanges(state);
  const name=id=>state.people[id]?identity(state,state.people[id]):'Former resident';
  dialog('Changes','NotebookText',sub(livePlay()?'Only your character’s values are visible.':'Latest 120 updates · newest first. AI reasons describe the model’s interpretation.')+
    (rows.map(r=>'<article class="delta"><small>Turn '+r.turn+' · '+esc(r.section)+'</small><strong>'+esc(name(r.id))+
      (r.target?' → '+esc(name(r.target)):'')+'</strong><div>'+r.values.map(([label,from,to])=>{
        const n=Math.round((to-from)*100)/100;
        return '<span class="'+(n>0?'gain':n<0?'loss':'')+'">'+esc(label)+' '+(Number.isFinite(n)?(n>0?'+':'')+n+' · ':'')+esc(from)+' → '+esc(to)+'</span>';
      }).join('')+'</div><small>Reason · '+esc(r.reason)+'</small></article>').join('')||sub('No score changes yet.')));
}
function logEditor(ids){
  const visible=visibleLog(state);
  const group=ids.split(',').map(id=>visible.find(e=>e.id===+id)).filter(Boolean);
  if(!group.length)return;
  const first=group[0];
  form('Edit message','Pencil',row('<strong>'+esc(first.name||'Scene')+'</strong><small>Turn '+first.turn+(first.time?' · '+first.time:'')+'</small>')+
    row(area('Message','messageText',group.map(formatPart).join(' '),7))+
    sub('Write movement in plain text, speech in “quotes” and special details or sounds in *asterisks*. Editing keeps past moves in place.')+
    row((first.from?btn('extendLog:'+first.id,'Continue','primary'):'')+btn('deleteLog:'+ids,icon('Trash2',16)+' Delete message','danger')),d=>{
      replaceMessage(state,group,d.messageText);
      panel.close();commit('dialogue');
    });
  $('[name=messageText]').maxLength=Math.max(12000,group.map(formatPart).join(' ').length);
}
function noteTab(id){
  for(const node of panel.querySelectorAll('[data-page]')){
    const key=node.dataset.page;
    node.hidden=key!==id;
    $('[data-do="noteTab:'+key+'"]').classList.toggle('active',key===id);
  }
  $('.content').scrollTop=0;
}
function notesDialog(tab='author'){
  const now=clock(state);
  form('Story & time','NotebookText','<section data-page="author">'+
    row(area('Author’s note','notes',state.notes,5))+
    row(select('Scene pace','pace',[['natural','Natural'],['slow','Slow burn'],['brisk','Brisk']],state.options.pace)+
      select('Tone','tone',[['character','Character default'],['warm','Warm'],['tense','Tense'],['playful','Playful'],['reflective','Reflective']],state.options.tone))+
    row(area('Next AI turn only','direction',state.direction,3))+
    sub('This cue is used once on the next AI round. It stays out of the scene log.')+'</section>'+
    '<section data-page="memory">'+row(area('Global memory / world context','worldContext',state.worldContext,9))+
    sub('Shared setting and history sent to every character in this story. Use a character’s Card for their description and Memory for private facts.')+'</section>'+
    '<section data-page="clock"><div class="timepiece">'+icon('Moon',26)+'<div><small id="dayLabel"></small><b id="clockLabel"></b></div></div>'+
    row(field('Day','day',now.day,'number')+field('Local time','time',now.time,'time'))+
    '<div class="presets">'+[['06','Dawn'],['12','Noon'],['18','Evening'],['23','Night']].map(([h,l])=>btn('setHour:'+h,l)).join('')+'</div>'+
    row(field('Minutes per turn','step',now.minutesPerTurn,'number'))+
    sub('Use 0 to pause the clock. Only a completed turn advances time. Changing the clock keeps AP and effect timers intact.')+
    (editing?'':row(btn('order',icon('ListOrdered',16)+' Turn order')))+'</section>',d=>{
      const before=state.time;
      setTime(state,+d.day,d.time,+d.step);
      if(editing){
        const {day,time}=clock(state);
        for(const line of state.log)Object.assign(line,{day,time});
        for(const a of Object.values(state.people))for(const line of a.memory)Object.assign(line,{day,time});
      }
      state.options.pace=d.pace;state.options.tone=d.tone;
      if(d.direction.trim())state.direction=d.direction.trim().slice(0,800);else delete state.direction;
      state.notes=d.notes.slice(0,1800);state.worldContext=d.worldContext.trim();
      panel.close();commit(state.time.minutes===before?.minutes?'notes':'clock');
    });
  $('.content').insertAdjacentHTML('beforebegin',tabbar([['author','Author’s note'],['memory','Global memory'],['clock','Clock']],tab,'noteTab:'));
  const f=$('#panel form').elements;
  $('#panel form').addEventListener('invalid',e=>noteTab(e.target.closest('[data-page]').dataset.page),true);
  f.notes.maxLength=1800;f.direction.maxLength=800;
  Object.assign(f.day,{min:1,max:999999,required:true});Object.assign(f.step,{min:0,max:1440,required:true});f.time.required=true;
  f.day.oninput=f.time.oninput=()=>{
    const preview={};
    try{setTime(preview,+f.day.value,f.time.value,0)}catch{return}
    const t=clock(preview);
    $('#dayLabel').textContent='Day '+t.day+' · '+t.period;
    $('#clockLabel').textContent=t.time;
    $('.timepiece svg').outerHTML=icon(t.period==='Night'?'Moon':'Sun',28);
  };
  f.day.oninput();noteTab(tab);
}
function hearingControls(o){
  return '<div id="acoustics">'+[
    ['hearingScale','Hearing multiplier',1,3,.1],['wallLoss','Wall sound loss',17,48,1],['doorLoss','Closed door loss',14,48,1]
  ].map(([key,label,base,max,step])=>'<label>'+label+'<output></output><input type="range" name="'+key+'" min="0" max="'+max+'" step="'+step+'" value="'+(o[key]??base)+'" data-base="'+base+'"></label>').join('')+
    row(btn('resetSound',icon('RotateCcw',15)+' Defaults'))+sub('Higher loss blocks more sound. At 1× the advanced sound budget is 24. Open doors cost no extra sound.')+'</div>';
}
function mapDialog(){
  dialog('Region map','Map', '<canvas id="bigmap" width="128" height="128"></canvas>'+
    sub('Each region spans 64 × 64 tiles. Inactive regions are paused.')+list(nodes(state).map((r,i)=>
      btn('go:'+i,icon(r.icon,22)+'<span><strong>' +esc(r.name)+'</strong><small>'+esc(r.about)+'</small></span><small class="push">'+(state.node===i?(editing?'Editing':'You are here'):(editing?'Edit region':'Fast travel'))+'</small>',state.node===i?'active':'')).join('')));
  if(!editing&&!livePlay()&&zones(state).length){
    const guide=document.createElement('div');guide.className='roomguide';
    guide.innerHTML='<h3>Walk to a room</h3>'+row(zones(state).map(({name,description},i)=>btn('room:'+i,esc(name),'',description)).join(''));
    $('.content').append(guide);
  }
  $('#bigmap').getContext('2d').drawImage($('#mini canvas'),0,0);
}
function orderDialog(){
  const cast=local(state);
  dialog('Turn order','ListOrdered',sub('Drag or use the arrows. Each round starts with you and continues down the list, wrapping at the bottom.')+
    list(cast.map(a=>'<div class="item order" data-actor="'+a.id+'">'+icon('GripVertical')+face(a)+'<strong class="grow">'+esc(a.name)+'</strong>'+
      btn('up:'+a.id,icon('ArrowUp'),'','Move up')+btn('down:'+a.id,icon('ArrowDown'),'','Move down')+'</div>').join('')));
  let drag;
  for(const el of panel.querySelectorAll('.order')){
    el.onpointerdown=e=>{
      if(e.target.closest('button'))return;
      drag=el;el.setPointerCapture(e.pointerId);el.classList.add('drag');e.preventDefault();
    };
    el.onpointermove=e=>{
      if(!drag)return;
      const hover=document.elementFromPoint(e.clientX,e.clientY)?.closest('.order');
      if(!hover||hover===drag)return;
      if(hover.getBoundingClientRect().top<el.getBoundingClientRect().top)hover.before(el);else hover.after(el);
      el.setPointerCapture(e.pointerId);
    };
    el.onpointercancel=el.onpointerup=()=>{
      if(!drag)return;
      drag.classList.remove('drag');drag=null;
      reorder([...panel.querySelectorAll('.order')].map(b=>b.dataset.actor));
    };
  }
}
function reorder(ids){
  const ordered=[...ids];
  state.order=state.order.map(id=>state.people[id].node===state.node?ordered.shift():id);commit();
}
function visionControls(o){
  const v=visionSettings(state);
  return '<div id="vision" hidden>'+row(select('Vision mode','vision',[
    ['all','Everything'],['classic','Classic'],['advanced','Advanced']],v.mode))+
    sub('Everything reveals the entire active region. Classic uses the forward half of a 10-step area with solid obstacles. Advanced combines a close square on all sides with a forward cone. Walls always block Advanced vision.')+
    '<div id="optics">'+[
      ['visionRadius','Close radius',v.radius,0,8,2],
      ['visionRange','Cone length',v.range,1,32,12],
      ['visionAngle','Cone angle',v.angle,15,180,100]
    ].map(([name,label,value,min,max,base])=>'<label>'+label+'<output></output><input type="range" name="'+name+'" min="'+min+'" max="'+max+'" value="'+value+'" data-base="'+base+'"></label>').join('')+
    row(check('Closed doors and wall lamps block sight','visionPartitions',v.partitions))+
    row(btn('resetVision',icon('RotateCcw',15)+' Restore 2 tiles · 12 tiles · 100°'))+
    sub('Walking turns the cone. The square stays centered on the viewer. You can spot someone close behind you. Their face can still be turned away.')+'</div><hr>'+
    row(check('Show vision area on map','visionOverlay',o.visionOverlay))+
    row(select('Viewer','viewer',[['','All local NPCs'],...shownCast().map(a=>[a.id,identity(state,a)])],o.viewer))+
    '<div class="visionKey"><span>Unseen</span><span>Visible</span><span>Close</span></div>'+
    sub('Outlines mark the selected viewers. The combined view shows any tile seen by at least one local NPC. Only one map overlay can be shown at once. Hearing stays independent.')+'</div>';
}
function visionOptions(d){
  return {vision:d.vision,visionRadius:+d.visionRadius,visionRange:+d.visionRange,visionAngle:+d.visionAngle,
    visionPartitions:!!d.visionPartitions,visionOverlay:!!d.visionOverlay,viewer:d.viewer};
}
function wireVision(f){
  const sliders=$('#optics').querySelectorAll('input[type=range]');
  for(const el of sliders){
    el.oninput=()=>{
      const side=2*Number(el.value)+1;
      el.previousElementSibling.textContent=el.name==='visionRadius'?el.value+' · '+side+'×'+side+' ('+side*side+')':
        el.value+(el.name==='visionAngle'?'°':' tiles');
    };
    el.oninput();
  }
  f.vision.onchange=()=>{$('#optics').hidden=f.vision.value!=='advanced'};
  f.vision.onchange();
  $('[data-do=resetVision]').onclick=()=>{
    for(const el of sliders){el.value=el.dataset.base;el.dispatchEvent(new Event('input',{bubbles:true}))}
  };
  f.overlay.onchange=()=>{if(f.overlay.checked)f.visionOverlay.checked=false};
  f.visionOverlay.onchange=()=>{if(f.visionOverlay.checked)f.overlay.checked=false};
}
function generationFields(f,d){
  const manual={...d};
  for(const [id] of parameters)if(f[id].dataset.auto==='1')delete manual[id];
  return optionsFrom(manual);
}
function generationTabs(){
  const g=config.generation||{};
  const people=(livePlay()?[]:local(state)).filter(a=>a!==player()).map(a=>[a.id,a.name]);
  return '<div id="parameters" hidden><h3>Generation</h3>'+
    sub('Shared across worlds. Numbers follow the selected model until edited. Clear a field to restore its suggested value. Neutral extras are omitted. Max context includes output.')+
    '<p id="paramInfo" role="status"></p>'+
    '<div class="paramGrid">'+parameters.map(([id,label,min,max,integer,type])=>
      '<label data-scope="'+(type||'')+'">'+label+'<input type="number" step="'+(integer||'any')+'" min="'+min+'" '+
      (max!=null?'max="'+max+'" ':'')+'name="'+id+'" value="'+esc(g[id])+'"></label>').join('')+'</div>'+
    row(area('Stop sequences · one per line','stops',g.stops,2))+
    sub('Short outputs or stop sequences may cut off the JSON reply. Reasoning uses the same output allowance.')+
    row(btn('resetGeneration','Reset parameters'))+'</div>'+
    '<div id="prompts" hidden><h3>Prompts</h3>'+

    row(select('Reply length for engaged characters','replyStyle',Object.entries(replyStyles),g.replyStyle||'detailed'))+
    sub('Length applies to the whole scene response. Quiet turns can be shorter. Dialogue is optional.')+
    '<div id="vPromptHint">'+row(btn('settingsTab:director','V2 · Open prompt manager'))+'</div>'+
    '<div id="legacyPrompts"><h3>V1 · Master Prompt</h3>'+
    sub('Keep the JSON rules and one {{scene}} in the raw template. V2 keeps separate instructions.')+
    row(area('System prompt','systemPrompt',g.systemPrompt||rules,9))+
    row(area('Raw prompt template','rawPrompt',g.rawPrompt||sceneTemplate,4))+
    row(btn('compactPrompt','Use compact system')+btn('resetPrompts',icon('RotateCcw',15)+' Restore defaults'))+
    '</div><hr><h3>Request inspector</h3>'+
    sub(livePlay()?'NPC prompts are hidden in Live mode.':'Preview uses the current form and world snapshot. Last sent shows the actual last NPC request body in this page, without connection headers. Keep private character details in mind when sharing.')+
    row(select('Character','previewActor',people,target.value))+
    row(btn('previewPrompt','Preview')+btn('lastPrompt','Last sent'))+
    '<p id="estimate" role="status"></p><textarea id="payload" readonly hidden rows="11" aria-label="Request body"></textarea></div>';
}
function wireGeneration(f){
  f.systemPrompt.maxLength=100000;f.rawPrompt.maxLength=50000;
  const existing=!livePlay()&&lastRequests.get(scope);
  $('[data-do=lastPrompt]').disabled=!existing;
  $('[data-do=previewPrompt]').disabled=!f.previewActor.value;
  const estimate=$('#estimate'),raw=$('#payload');
  const clear=()=>{estimate.textContent='';raw.hidden=true;raw.value=''};
  const show=(label,payload)=>{
    const {body,tokens,output,limit,trimmed,corrected}=payload;
    estimate.textContent=label+' · ~'+tokens+' input + '+output+' output / '+limit+(trimmed?' · Context trimmed':'')+(corrected?' · Retried after rejection of '+corrected:'');
    raw.hidden=false;raw.value=JSON.stringify(body,null,2);raw.scrollTop=0;
  };
  $('[data-do=resetGeneration]').onclick=()=>{
    for(const [id] of parameters)f[id].dataset.auto='1';
    f.stops.value='';update();
  };
  $('[data-do=compactPrompt]').onclick=()=>{f.systemPrompt.value=compactRules;clear()};
  $('[data-do=resetPrompts]').onclick=()=>{f.systemPrompt.value=rules;f.rawPrompt.value=sceneTemplate;f.replyStyle.value='detailed';clear()};
  $('[data-do=lastPrompt]').onclick=()=>show(existing.name+' · Turn '+existing.turn,existing);
  $('[data-do=previewPrompt]').onclick=()=>{
    clear();
    try{
      const fields=Object.fromEntries(new FormData($('#panel form')));
      const c={director:studio.collect(),provider:fields.provider,model:fields.model.trim(),effort:fields.effort,capabilities:modelMetadata(fields,config),generation:generationFields(f,fields)};
      const a=state.people[fields.previewActor],interval=Number(fields.interval);
      const preview={...state,options:{...state.options,clothing:fields.clothingLore,rp:fields.rp,allowControl:!!fields.allowControl,...visionOptions(fields)}};
      const scene=perception(preview,a,!!state.pending[a.id],interval>0&&(state.rounds[state.node]+1)%interval===0,c.director);
      show(a.name+' · Preview',prepare(c,rules,scene,true));
    }catch(err){estimate.textContent=err.message}
  };
  $('#panel form').addEventListener('input',e=>{if(e.target!==raw)clear()});
  for(const [id] of parameters){
    const el=f[id];
    el.dataset.auto=el.value===''?'1':'0';
    el.oninput=()=>{el.dataset.auto=el.value===''?'1':'0';if(id==='context'||id==='maxTokens')update()};
    el.onblur=()=>{if(!el.value){el.value=el.placeholder;update()}};
  }
  function update(){
    clear();
    const c={provider:f.provider.value,url:f.url.value,model:f.model.value,effort:f.effort.value};
    const {values,levels,effort,keys,known,contextCap,outputCap}=modelProfile({...c,capabilities:modelMetadata(c,config)});
    const manualLimit=f.context.dataset.auto==='0'?+f.context.value:values.context;
    const limit=Math.min(manualLimit,contextCap);
    if(limit>=256)values.maxTokens=Math.min(values.maxTokens,Math.floor(limit/2));
    for(const [id] of parameters){
      const el=f[id];
      el.disabled=!['context','maxTokens'].includes(id)&&!Object.hasOwn(keys,id);
      el.parentElement.hidden=el.disabled;
      el.placeholder=String(values[id]);
      if(el.dataset.auto==='1'&&el!==document.activeElement)el.value=values[id];
    }
    f.stops.disabled=!keys.stops;f.stops.closest('.row').hidden=f.stops.disabled;
    const hint=known?'Model parameter list applied. ':'Provider profile applied. ';
    const caps=[contextCap<Infinity?'Context cap '+contextCap:'',outputCap<Infinity?'Output cap '+outputCap:''].filter(Boolean).join(' · ');
    const clipped=+f.context.value>contextCap||+f.maxTokens.value>outputCap;
    $('#paramInfo').textContent=hint+caps+(clipped?' · Higher values will be capped.':'');
    f.effort.disabled=!levels.length;
    const effective=effort?effort==='minimal'?'Min':effort==='xhigh'?'Extra high':effort[0].toUpperCase()+effort.slice(1):'Auto';
    $('#thinkingInfo').textContent=!levels.length?'No adjustable thinking level reported for this model. No effort will be sent.':
      'Effective level · '+effective+(effort&&effort!==c.effort?' (closest supported setting)':'')+
      (effort?'.':'. The provider chooses the level.')+' Higher levels can take longer and use more tokens.';
  }
  f.model.oninput=f.effort.onchange=update;
  update();
  return update;
}
function settingsDialog(){
  const o=state.options;
  form('Settings','Settings','<div id="general">'+
    row(select('AI system','engineVersion',[[1,'V1 · Classic'],[2,'V2 · Director']],director.version))+
    row('<label>Max AP per turn<input required type="number" name="maxAP" min="1" step="1" value="'+maxAP(state)+'"></label>')+
    sub('Each character starts with this movement budget. Default 6. Changing the limit keeps points already spent. Fatigue, injury and sleep still apply.')+
    row(check('Run explicit actions typed in Play chat','chatActions',o.chatActions!==false))+
    sub('Recognizes direct actions such as “I walk to Alice.” Turn this off to keep Play chat narrative. Map and action buttons still work.')+
    row(check('Let NPC replies also write my character’s response','allowControl',o.allowControl))+
    sub('Off by default. Continue can decide for your character for one editable draft without changing this switch. Use User in chat to write another person’s visible actions and dialogue without switching control.')+
    row(select('Clothing lore','clothingLore',[['light','Light · outer to inner'],['full','Full · slots and descriptions']],o.clothing))+
    sub('Light uses * for a visible inner layer. Mark it in Outfit when equipping. Hidden layers are private.')+
    row(select('RP mode','rp',[['omniscient','Omniscient'],['live','Live'],['god','God']],editing?localStorage.getItem('vtavern:rp')||'omniscient':o.rp))+
    sub('Omniscient shows the reader every scene and thought. Live follows the controlled character’s senses and hides other minds. God also grants the controlled character full story knowledge. NPCs keep their own senses.')+
    '<div id="vShortcut">'+row(btn('settingsTab:director','Customize V2','primary'))+'</div>'+
    row('<h3>Model connection</h3>')+
    sub('AI is required for turns. The provider, model and key are saved across worlds in this browser. Only save credentials on a trusted device.')+
    '<div id="storageStatus" role="status">'+esc(storageWarning)+'</div>'+
    row(select('Provider','provider',Object.entries(providers).map(([id,v])=>[id,v[0]]),config.provider))+
    row(field('API base URL','url',config.url,'url',240))+
    row(field('API key','key','','password',500)+btn('forgetDevice',icon('Trash2',15)+' Forget connection','danger'))+
    row(field('Model ID','model',config.model,'text',180)+btn('models',icon('RefreshCw',15)+' Fetch models'))+
    '<div id="modelList" hidden></div><div id="modelStatus" aria-live="polite"></div>'+
    row(select('Requests per turn','budget',[1,2,3,4,5].map(i=>[i,i]),o.budget))+
    '<div id="effort">'+select('Thinking effort','effort',efforts,config.effort)+
    '<p id="thinkingInfo" aria-live="polite"></p></div>'+
    sub('AI sends notes, character context, observations and relevant memories to the selected provider. Requests can cost money. Use a trusted URL.')+
    '<hr>'+row(check('Show neighboring regions','neighbors',o.neighbors)+check('Tile grid','grid',o.grid)+check('Character names','labels',o.labels)+check('Room names on map','roomNames',o.roomNames))+
    row(field('Status check interval in turns (0 disables)','interval',o.interval,'number'))+
    row(btn('help',icon('CircleHelp')+' Help')+(editing?'':btn('reset',icon('RotateCcw')+' Start a new game')))+'</div>'+
    '<div id="hearing" hidden>'+row(select('Hearing mode','hearing',[
      ['all','Everything'],['classic','Classic'],['flow','Advanced']],o.hearing))+
    sub('Everything lets every character hear speech across regions. Inactive regions stay paused. Classic uses distance and line of sight. Advanced carries sound along open paths, with loss through walls and closed doors.')+
    hearingControls(o)+'<hr>'+row(check('Show hearing area on map','overlay',o.overlay))+
    row(select('Listener','listener',[['','All local NPCs'],...shownCast().map(a=>[a.id,a.name])],o.listener))+
    '<div class="scale"></div><div class="legend"><span>Silent</span><span>Unlikely</span><span>Certain</span></div>'+
    sub('The combined map shows the best chance among local NPCs. Each listener rolls once per spoken line. Hearing does not force a reply.')+'</div>'+visionControls(o)+generationTabs()+'<div id="director" hidden></div>',async d=>{
      if(!Number.isSafeInteger(+d.maxAP)||+d.maxAP<1)throw Error('Max AP must be a positive whole number.');
      endpoint(d.url);
      const generation=generationFields(f,d),capabilities=modelMetadata(d,config);
      const limits=modelProfile({...d,capabilities});
      if(generation.maxTokens&&Math.min(generation.maxTokens,limits.outputCap)>=Math.min(generation.context??limits.values.context,limits.contextCap))throw Error('Max output must be smaller than Max context.');
      localStorage.setItem('vtavern:rp',d.rp);
      localStorage.setItem('vtavern:clothing',d.clothingLore);
      o.maxAP=+d.maxAP;
      o.chatActions=!!d.chatActions;
      o.allowControl=!!d.allowControl;
      localStorage.setItem('vtavern:allowControl',o.allowControl?'1':'0');
      o.clothing=d.clothingLore;
      if(!editing)o.rp=d.rp;
      if(d.rp==='live'){traces.length=0;lastRequests.clear();if(building&&!editing)build(false)}
      const priorVersion=director.version;
      director=studio.save();
      if(director.version!==priorVersion||director.version===2&&!director.flags.inspector){traces.length=0;lastRequests.clear()}
      try{localStorage.setItem(generationKey,JSON.stringify(generation))}catch{toast('Generation settings kept for this page only.')}
      config={provider:d.provider,url:d.url.trim(),model:d.model.trim(),key:d.key.trim(),effort:f.effort.value,capabilities};
      const form=$('#panel form');
      form.querySelector('[type=submit]').disabled=true;
      try{await saveConnection(config);storageWarning=''}
      catch{storageWarning='Connection kept only until this page closes. Check browser storage or use localhost / HTTPS.';toast(storageWarning)}
      config.generation=generation;
      Object.assign(o,visionOptions(d),{hearing:d.hearing,hearingScale:+d.hearingScale,wallLoss:+d.wallLoss,doorLoss:+d.doorLoss,overlay:!!d.overlay,listener:d.listener,roomNames:!!d.roomNames,grid:!!d.grid,labels:!!d.labels,neighbors:!!d.neighbors,interval:Math.max(0,Math.floor(+d.interval)),budget:+d.budget});
      if(form.isConnected)panel.close();commit();
    });
  $('.content').insertAdjacentHTML('beforebegin',tabbar([['general','General'],['director','V2'],['hearing','Hearing'],['vision','Vision'],['parameters','Parameters'],['prompts','Prompts']],'general','settingsTab:'));
  const f=$('#panel form').elements, box=$('#modelList'),status=$('#modelStatus');
  studio=directorEditor($('#panel form'),director,traces);
  wireVision(f);
  const showEffort=wireGeneration(f);
  f.url.oninput=()=>{f.key.value='';f.model.value='';box.hidden=true;status.textContent='';showEffort()};
  f.provider.onchange=()=>{f.url.value=providers[f.provider.value][1];f.url.oninput()};
  f.key.autocomplete='off';f.key.value=config.key||'';
  panel.addEventListener('close',()=>{f.key.value='';studio=null},{once:true});
  $('[data-do=forgetDevice]').onclick=async()=>{
    try{
      await forgetConnection();
      Object.assign(config,defaults,{key:'',model:'',capabilities:undefined});storageWarning='';
      f.provider.value=config.provider;f.provider.onchange();f.effort.value=config.effort||'default';showEffort();
      $('#storageStatus').textContent='Connection removed from this browser.';render();
    }catch{$('#storageStatus').textContent='Could not forget the saved connection.'}
  };
  const sliders=Array.from($('#acoustics').querySelectorAll('input'));
  for(const slider of sliders){
    slider.oninput=()=>slider.previousElementSibling.textContent=slider.name==='hearingScale'?Number(slider.value).toFixed(1)+'×':slider.value;
    slider.oninput();
  }
  f.hearing.onchange=()=>{
    $('#acoustics').hidden=f.hearing.value==='all';
    for(const slider of sliders.slice(1))slider.parentElement.hidden=f.hearing.value!=='flow';
  };
  f.hearing.onchange();
  $('[data-do=resetSound]').onclick=()=>{for(const el of sliders){el.value=el.dataset.base;el.oninput()}};

  const button=$('[data-do=models]');
  button.onclick=async()=>{
    const draft=Object.fromEntries(new FormData($('#panel form')));
    status.textContent='Loading models…';button.disabled=true;box.hidden=true;
    try{
      const ids=await listModels(draft);
      if(f.provider.value!==draft.provider||draft.url!==f.url.value||!box.isConnected)return;
      const selected=ids.includes(f.model.value)?f.model.value:ids[0];
      f.model.value=selected;showEffort();
      box.innerHTML=field('Filter models','filterModels','','search',120)+select('Available models','available',ids.map(id=>[id,id]),selected);
      f.filterModels.oninput=()=>{
        const filtered=ids.filter(id=>id.toLowerCase().includes(f.filterModels.value.toLowerCase()));
        f.available.innerHTML=options(filtered.map(id=>[id,id]),f.model.value);
        f.available.disabled=!filtered.length;
        if(filtered.length){f.model.value=f.available.value;showEffort()}
        status.textContent=filtered.length+' matching models.';
      };
      box.hidden=false;
      f.available.onchange=()=>{f.model.value=f.available.value;showEffort()};
      status.textContent=ids.length+' models found.';
    }catch(err){status.textContent=errorMessage(err)}
    finally{button.disabled=false}
  };
}
function castDialog(){
  dialog('Characters','Users',list(state.order.filter(id=>!livePlay()||visibleToUser(state,state.people[id])).map(id=>{
    const a=state.people[id];
    return btn('person:'+id,face(a)+'<span><strong>'+esc(identity(state,a))+(a===player()?' · Playing':'')+(a.id===mainId(state)?' · Main':'')+'</strong><small>'+esc(locationName(state,a))+' · '+(livePlay()&&a!==player()?'In sight':esc(a.mood))+'</small></span><span class="push">'+icon('ChevronRight')+'</span>');
  }).join(''))+row(btn('newperson',icon('UserPlus')+' New character','primary')+btn('generatePerson',icon('Sparkles',16)+' Generate with AI')+btn('order',icon('ListOrdered')+' Turn order')));
}
function handle(action){
  const [cmd,id,k,v]=action.split(':');
  if(cmd==='close')return panel.close();
  if(busy)return cmd==='end'?controller.abort():toast('Finish the current turn first.');
  if(editing&&building&&['cast','book','travel','settings'].includes(cmd))build(false);
  if(placing&&!['placeActor','in','out','center','focus'].includes(cmd))cancelPlacement();
  if(building&&!editing&&['clock','notes','travel','cast','book','order','settings','person'].includes(cmd))return toast('Finish building first.');
  const main=$('main');
  switch(cmd){
    case 'map': main.className='';build(false);view.reset();return;
    case 'worlds':case 'finishDesign':return showMenu();
    case 'world':return showMenu(id);
    case 'newWorld':return newWorldDialog();
    case 'startGame':return startGame();
    case 'loadGame':return enter(archive.load(id));
    case 'design':return designMode(id);
    case 'menuSettings':return designMode('settings');
    case 'placeActor':return placeActor(id);
    case 'generatePerson':return characterIdea();
    case 'personActions':return personActions(id);
    case 'draftAction':return draftAction(+id);
    case 'tryAction':return useAction(state.discoveries[+id]);
    case 'useAction':return useAction(state.catalog.actions[id],k);
    case 'notes':return notesDialog();
    case 'clock':return notesDialog('clock');
    case 'noteTab':return noteTab(id);
    case 'setHour':{
      const t=$('#panel [name=time]');t.value=id+':00';return t.oninput();
    }
    case 'retryFailed':panel.close();return turn({},id==='retry');
    case 'continueText':return extend(message,writer.value||state.controlled);
    case 'extendLog':{
      const first=visibleLog(state).find(e=>e.id===+id);
      if(first)return extend($('[name=messageText]'),first.from,first);
      return;
    }
    case 'editLog':return logEditor(id);
    case 'deleteLog':return dialog('Delete message?','Trash2',sub('Remove this message from the log and the memories of its witnesses?')+
      row(btn('editLog:'+id,'Cancel')+btn('confirmLog:'+id,'Delete','danger')));
    case 'confirmLog':
      for(const key of id.split(','))changeLine(state,+key,null);
      panel.close();return commit('dialogue');
    case 'main':
      if(state.mainCharacter===id)delete state.mainCharacter;
      else state.mainCharacter=id;
      commit('perspective');profile(id);return;
    case 'facing':return compass(id);
    case 'faceDir':turnTo(state.people[id],k);commit('facing');return profile(id);

    case 'room':panel.close();return turn({action:'visit',room:zones(state)[+id].name});
    case 'continue':return turn({action:'continue'});
    case 'settingsTab':
      if(id==='director')studio.open();
      for(const name of ['general','director','hearing','vision','parameters','prompts']){
        $('#'+name).hidden=name!==id;
        $('.tabs [data-do="settingsTab:'+name+'"]').classList.toggle('active',name===id);
      }
      $('.content').scrollTop=0;return;
    case 'back':return restore(historyLog.at-1);
    case 'forward':return restore(historyLog.at+1);
    case 'retry':return turn({},true);
    case 'tag':
      tagging=!tagging;build(true);
      if(tagging)toast('Tap inside a walled room with a door.');
      return;
    case 'untag':
      removeTag(state,{node:state.node,x:+id,y:+k});panel.close();return commit('build');
    case 'use':{
      panel.close();
      const x=+id,y=+k,object=tile(state,x,y).obj;
      return turn({action:v==='cross'?'walk':['sit','eat'].includes(v)?v:'use',object,x,y,verb:v});
    }
    case 'control':
      if(control(state,id)){
        target.value='';writer.value='';draft();panel.close();view.center();commit();
        toast((editing?'New games start as ':'Playing as ')+player().name+'.');
      }
      return;
    case 'deleteActor':
      return dialog('Remove character','Trash2',sub('Remove '+esc(state.people[id].name)+' from this world? Past dialogue stays in the log.')+
        row(btn('close','Cancel')+btn('confirmDelete:'+id,'Remove character','danger')));
    case 'confirmDelete':
      if(removeActor(state,id)){panel.close();commit()}
      return;
    case 'confirmRevise':return revise(true);
    case 'in':return view.scale(1.25);
    case 'out':return view.scale(.8);
    case 'center':return view.center();
    case 'grid':state.options.grid=!state.options.grid;return commit();
    case 'focus':main.classList.toggle('focus');break;
    case 'expand':main.classList.toggle('expanded');$('#log').scrollTop=$('#log').scrollHeight;break;
    case 'build':case 'done':if(livePlay()&&!building)return toast('Switch out of Live to edit the world.');
      main.classList.remove('expanded');return build(!building);
    case 'undo':if(historyLog.current.kind==='build')restore(historyLog.at-1);return;
    case 'rotateBuild':
      if(!$('[data-do=rotateBuild]')?.disabled)rotation=(rotation+1)%4;
      return view.draw();
    case 'applyBuild':return placeBrush(pin);
    case 'brush':tagging=false;brush=id;pin=null;shape='one';rotation=0;
      for(const el of document.querySelectorAll('#buildbar button'))el.classList.toggle('active',el.dataset.do===action);
      brushOptions();return view.draw();
    case 'ongoing':return ongoing();
    case 'stopOne':{
      const pair=sessions(state,player())[+id];
      if(pair&&endActivity(state,player(),undefined,pair))commit('action');
      return ongoing();
    }
    case 'endActivity':if(endActivity(state,player()))commit('action');return;
    case 'end':return turn();
    case 'settings':return settingsDialog();
    case 'reset':
      if(!lobby.hidden||editing)return;
      save();if(saveFailed)return;
      return startGame();
    case 'travel':return mapDialog();
    case 'go':{
      if(editing)return designRegion(+id);
      panel.close();
      if(+id!==state.node&&!travel(state,+id))return toast('Travel failed.');
      view.reset();return commit();
    }
    case 'stand':panel.close();return turn({action:'stand'});
    case 'walk':case 'toggle':panel.close();return turn({action:cmd,x:+id,y:+k});
    case 'order':return livePlay()?toast('Turn order is hidden in Live mode.'):orderDialog();
    case 'up':case 'down':{
      const ids=local(state).map(a=>a.id),i=ids.indexOf(id),j=i+(cmd==='up'?-1:1);
      if(j<0||j>=ids.length)return;
      [ids[i],ids[j]]=[ids[j],ids[i]];reorder(ids);return orderDialog();
    }
    case 'cast':return castDialog();
    case 'newperson':return newPerson();
    case 'person':return profile(id,+k||0);
    case 'talk':panel.close();target.value=id;main.className='';message.focus();return;
    case 'book':return catalog(id);
    case 'generateDef':return definitionIdea(id);
    case 'editdef':return editDefinition(id,k);
    case 'entry':return editEntry(id,k,v);
    case 'remove':return removeEntry(id,k,v);
    case 'changes':return changesPanel();
    case 'trait':{
      const prior=capture(state,[state.people[id]]);
      return traitEditor(state,state.people[id],k,v,{form,config,shared:archive.shared,finish(){
      changes(state,prior);commit();profile(id,1);
      if(v){const sel=$('[name=other]');sel.value=v;sel.onchange()}
    }});
    }
    case 'life':{
      const prior=capture(state,[state.people[id]]);
      return characterEditor(state,state.people[id],director,{form,config,playing:!editing,finish(){changes(state,prior);commit();profile(id,1)}});
    }
    case 'edit':return editPerson(id,k);
    case 'lock':{
      const a=state.people[id];a.locked[k]=!a.locked[k];commit();return profile(id,k==='clothes'?2:0);
    }
    case 'fill':return autoFill(id,k);
    case 'help':return dialog('How to play','CircleHelp',
      '<h3>Words and actions</h3>'+sub('Select someone or use their name. Put speech in double quotes. Write movement in plain text. Mark a sound or emphasis with asterisks. You tap the door twice. *Knock, knock.* “Alice?”')+
      '<h3>Shared actions</h3>'+sub('Try typing <em>You thumb wrestle with Alice.</em> Use Catalog → Actions to check duration and distance. You move into range automatically. Use End on the activity card or move apart. To interrupt a trip, say “Come back” or “Stop here” within hearing range.')+
      '<h3>Movement</h3>'+sub('Tap a tile or use WASD and Q/E/Z/C for diagonals. A step costs 1 AP. Chat and interactions are free. Only End turn or Space advances time. Continue resumes a longer route after AP refills. Tap a character to swap places or take control.')+
      '<h3>Worlds and turns</h3>'+sub('Use Worlds to switch saves. Pan by dragging. The mini map opens travel and room controls. Tap the clock to adjust time or open turn order. Tap a pencil to edit or delete a message. Space waits a turn. In Build, use Label inside an enclosed room with a door. Try the hearing overlay in Settings. The arrows undo and redo. Regenerate repeats the last AI turn. Ctrl+Up revises your last line. Ctrl+Enter ends the turn.')+
      '<h3>Build</h3>'+sub('Pick a piece and a footprint. Hover or tap to preview. Green means clear, red marks a conflict. Rotate with the arrow or R. Click to place, or on touch screens tap again or press Place. Erasing a multi-tile piece removes it as a unit. Undo restores it.')+
      '<h3>Outfit</h3>'+sub('Choose a slot to try on clothes before equipping. Catalog → Clothing lets you change the appearance and dye for everyone wearing that item. Select Visible to show an inner layer.')+
      '<h3>Characters</h3>'+sub('Change feelings in Mind. Lock a relationship to prevent automatic edits. Use Memory to pin lasting facts. The gear fills gaps using an extra AI request. Card sets personality and voice. Pin a main character for second-person narration, or leave it unpinned to follow Control.'));
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(el){
    try{handle(el.dataset.do)}
    catch(err){dialog('Could not open','CircleAlert',sub(esc(err.message)))}
  }
  else if(e.target.matches('#log img[data-id]'))handle('person:'+e.target.dataset.id);
});
async function extend(field,id,first){
  const button=$(first?'[data-do^="extendLog"]':'[data-do="continueText"]');
  const status=text=>first?$('.error').textContent=text:toast(text);
  if(!configured(config))return status('Choose a model in Settings first.');
  if(button.dataset.pending)return;
  const prefix=field.value,current=state,actor=writer.value,turn=state.turn,seq=state.sequence,rp=state.options.rp,controlled=state.controlled;
  if(prefix.length>=field.maxLength)return status('Message full.');
  const pov=mainId(state);
  const abort=new AbortController(),stop=()=>abort.abort();
  if(first)panel.addEventListener('close',stop,{once:true});
  button.dataset.pending='1';button.disabled=true;button.textContent='Writing…';
  try{
    const result=await continueText({...config,director:activeDirector()},current,id,prefix,first,abort.signal);
    if(abort.signal.aborted||!field.isConnected||current!==state||field.value!==prefix||actor!==writer.value||
       state.turn!==turn||state.sequence!==seq||mainId(state)!==pov||rp!==state.options.rp||controlled!==state.controlled||!first&&(!lobby.hidden||busy))return;
    field.value=result.slice(0,field.maxLength);
    if(!first)draft(field.value);
    field.focus();field.setSelectionRange(field.value.length,field.value.length);
    field.scrollTop=field.scrollHeight;field.scrollLeft=field.scrollWidth;
  }catch(e){if(!abort.signal.aborted&&field.isConnected)status(errorMessage(e))}
  finally{panel.removeEventListener('close',stop);delete button.dataset.pending;button.textContent='Continue';button.disabled=busy}
}
$('#chat').onsubmit=e=>{
  e.preventDefault();
  if(!message.value.trim()||busy||building)return;
  const input={text:message.value,target:target.value};
  if(!writer.value)return turn(input);
  input.author=writer.value;
  if(!writeScene(state,input.author,input.text,input.target))return toast('Choose a visible actor.');
  message.value='';draft('');commit('message',input);
};
function revise(confirmed=false){
  const frames=historyLog.frames;
  let i=historyLog.at;
  while(i>0&&frames[i].kind!=='message')i--;
  if(i<1){panel.close();return toast('No recent message to edit.')}
  if(!confirmed&&(i!==historyLog.at||message.value)){
    return dialog('Edit last message','Pencil',sub('Rewind to just before this message and replace your draft? Sending a revision replaces later turns.')+
      sub(esc(frames[i].input.text))+row(btn('close','Cancel')+btn('confirmRevise','Rewind and edit','primary')));
  }
  panel.close();restore(i-1);
  writer.value=frames[i].input.author||'';
  message.value=frames[i].input.text;target.value=frames[i].input.target||'';
  draft(message.value);message.focus();
}
window.onkeydown=e=>{
  if(!lobby.hidden)return;
  if(placing&&e.key==='Escape'){cancelPlacement();return}
  if(!panel.open&&!building&&!busy&&(e.ctrlKey||e.metaKey)){
    if(e.key==='Enter'){e.preventDefault();return turn()}
    if(e.key==='ArrowUp'){e.preventDefault();return revise()}
    if(!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&['z','y'].includes(e.key.toLowerCase())){
      e.preventDefault();return handle(e.shiftKey||e.key.toLowerCase()==='y'?'forward':'back');
    }
  }
  if(panel.open||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.key==='Escape'&&building&&pin){pin=null;view.draw();return}
  if(e.key==='Escape'){cancelPlacement();if(building)build(false);$('main').className='';return}
  if(busy||e.repeat||placing)return;
  if(e.key===' '){e.preventDefault();return turn()}
  if(e.key==='b')return handle('build');
  if(building&&e.key.toLowerCase()==='r'&&!tagging)return handle('rotateBuild');
  if(building&&e.key==='Enter'&&pin&&e.target.tagName!=='BUTTON')return placeBrush(pin);
  if(building||editing)return;
  const q={q:[-1,-1],e:[1,-1],z:[-1,1],c:[1,1],w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
  if(q){
    e.preventDefault();const x=player().x+q[0],y=player().y+q[1];
    if(pathTo(state,player(),{x,y})?.length===1)return turn({action:'walk',x,y});
    toast('That step is blocked.');
  }
};

const catalogs={perks:'Perks',effects:'Status effects',clothes:'Clothing',actions:'Actions'};
const tabbar=(items,index,action)=>'<div class="tabs">'+items.map(([key,name])=>btn(action+key,name,String(key)===String(index)?'active':'')).join('')+'</div>';
function newPerson(draft={},brief=''){
  const looks=colors.map((_,i)=>'<label style="min-width:38px;flex:0">'+face({id:'',look:i,name:''})+'<input type="radio" name="look" value="'+i+'" '+(!i?'checked':'')+'></label>').join('');
  form('New character','UserPlus',(brief?row(btn('reviseCharacter','Revise idea')):'')+
    row(field('Name','name',draft.name,'text',24)+field('Mood','mood',draft.mood||'Calm','text',40))+
    row(looks)+row(area('Character description','raw',draft.raw))+row(check('Share this card with characters who can see me','publicCard',true))+row(field('Goal','goal',draft.goal,'text',180)),d=>{
    if(!d.name.trim())throw Error('Enter a name.');
    const [x0,y0]=nodes(state)[state.node].spawn;
    const p=player().node===state.node?player():{x:x0,y:y0}, id=crypto.randomUUID();
    for(let r=1;r<=12;r++)for(let x=p.x-r;x<=p.x+r;x++)for(let y=p.y-r;y<=p.y+r;y++){
      if(walkable(state,x,y,p)&&!occupant(state,x,y)&&!tile(state,x,y).obj){
        state.people[id]=person(id,d.name.trim(),x,y,state.node,+d.look,d.raw,d.goal,[],d.mood||'Calm');
        state.people[id].publicCard=!!d.publicCard;
        state.order.push(id);commit();return profile(id);
      }
    }
    throw Error('No nearby tile is free.');
  },'Add character');
  if(brief)$('[data-do=reviseCharacter]').onclick=()=>characterIdea(brief);
}
function profile(id,tab=0){
  if(livePlay()&&id!==state.controlled){
    const b=state.people[id];
    if(!visibleToUser(state,b))return toast('Out of sight.');
    return dialog(identity(state,b),'UserRound',row(face(b)+sub('Live · visible clothing'))+
      Object.values(outfit(state,b)).map(o=>sub(esc(o.name))).join('')+
      row(btn('talk:'+id,'Talk')+btn('personActions:'+id,'Actions')+btn('control:'+id,'Control')+btn('main:'+id,'Make main character')));
  }
  const a=state.people[id],c=state.catalog;
  const tabs=tabbar(Object.entries(['Overview','Mind','Outfit','Memory','Card']),tab,'person:'+id+':');
  function heading(key,title,actions=''){
    return row('<h3 class="grow">'+title+'</h3>'+actions+
      btn('lock:'+id+':'+key,icon(a.locked[key]?'Lock':'LockOpen',15),a.locked[key]?'active':'','Lock automatic updates')+
      btn('fill:'+id+':'+key,icon('Settings',16),'','Fill missing details'));
  }
  function group(key,body=false){
    const items=a[key].filter(e=>key!=='perks'||!!c.perks[e.id].body===body);
    const chips=items.map(e=>{
      const def=c[key][e.id],tier=def.levels?.length?' '+tiers[e.tier-1]:'';
      const text=def.name+tier;
      return '<button class="chip" style="--tone:'+def.color+'" title="'+esc(def.desc)+'" data-do="entry:'+id+':'+key+':'+e.id+'">'+esc(text)+
        '<small>'+esc(e.mode||effectTime(e,e.left))+'</small></button>';
    }).join('');
    return heading(key,body?'Physical traits':catalogs[key],btn('entry:'+id+':'+key+':'+(body?'physical':'add'),icon('Plus',16),'','Add'))+
      row(chips||'<small>None yet</small>');
  }
  let html='';
  if(tab===0){
    const current=activityState(state,a);
    const summary=current?'<hr><h3>'+esc(current.name)+' · '+esc(current.status)+'</h3>'+
      sub(esc(current.with==='self'?'Self':state.people[current.with]?.name||'Former partner')+' · '+current.turns+' turn'+(current.turns===1?'':'s')+
        (current.reason?' · '+esc(current.reason):'')):'';
    html=row(face(a)+'<div class="grow"><strong>'+esc(identity(state,a))+(mainId(state)===id?' · Main':'')+(a.lying?' · Lying down':'')+'</strong><br><small>'+esc(locationName(state,a))+' · '+a.x+', '+a.y+' · '+remaining(a,state)+' AP</small></div>'+
      (!editing&&a.node===state.node&&a!==player()?btn('talk:'+id,icon('MessageCircle',16)+' Talk','primary'):''))+summary+
      '<div class="sceneTools">'+btn('placeActor:'+id,icon('Crosshair',16)+(editing?' Set position':' Teleport'))+
      btn('facing:'+id,facingIcon(a.facing)+' Face '+bearings[a.facing][2],'','Face direction · 0 AP')+
      btn('main:'+id,state.mainCharacter===id?'Unpin main character':'Make main character',state.mainCharacter===id?'active':'','Use second-person narration for this character. Unpin to follow Control.')+'</div>'+
      '<hr>'+heading('profile','Identity',btn('edit:'+id+':profile',icon('Pencil',15),'','Edit'))+
      sub('Age '+(a.age||'—')+' &nbsp; · &nbsp; Height '+(a.height||'—')+' cm &nbsp; · &nbsp; Weight '+(a.weight||'—')+' kg')+
      '<hr>'+group('perks')+'<hr>'+group('effects');
    if(a===player()&&!editing)html+=row(btn('personActions:'+id,'Self actions')+btn('ongoing','Active actions · '+sessions(state,a).length));
    if(a!==player())html+='<hr>'+row(btn('control:'+id,icon('UserRound',16)+(editing?' Start as':' Control'))+
      (!editing&&a.node===state.node?btn('walk:'+a.x+':'+a.y,'Move here / swap')+btn('personActions:'+id,icon('Hand',16)+' Actions'):'')+
      btn('deleteActor:'+id,icon('Trash2',15)+' Remove','danger'));
    if(!editing&&a===player()){
      if(a.seated||a.lying)html+=row(btn('stand','Stand up'));
      else if(tile(state,a.x,a.y)?.obj==='bed')html+=row(btn('use:'+a.x+':'+a.y+':rest','Lie down'));
    }
  } else if(tab===1){
    const partners=state.order.filter(v=>v!==id&&(!livePlay()||visibleToUser(state,state.people[v])||a.memory.some(e=>e.from===v)||a.relations[v])).map(v=>[v,identity(state,state.people[v])]);
    html=(activeDirector()?row(btn('life:'+id,'V2 · Personality, life & inventory','primary'))+
      row(btn('trait:'+id+':needs','Custom needs')+btn('trait:'+id+':dna','Custom DNA')):'')+
      row('<h3 class="grow">'+esc(a.mood)+'</h3>'+btn('edit:'+id+':mind',icon('Pencil',16)+' Edit'))+
      '<h3>Goal</h3>'+sub(esc(a.goal||'Not set'))+(a.plan?sub('On the way · '+esc(a.plan.room||objects[a.plan.object]||state.people[a.plan.target]?.name||a.plan.action)):'')+
      '<h3>Motivation</h3>'+sub(esc(a.motivation||'Not set'))+
      '<hr>'+row(select('Feelings toward','other',partners,partners[0]?.[0]))+'<div id="bonds"></div>';
  }else if(tab===2){
    html=wardrobe({...a,name:identity(state,a)},c.clothes,{esc,btn})+'<hr>'+group('perks',true);
  }else if(tab===3){
    html=(activeDirector()?row(btn('life:'+id,'V2 · Memories & private thoughts')):'')+'<form id="longterm">' +row(area('Pinned facts · always included','pins',a.pins,3))+
      row(submit('Save memory'))+'</form><hr><h3>Remembered facts</h3>'+
      (a.facts.length?a.facts.slice().reverse().map(f=>'<p><small>Turn '+f.turn+'</small> '+esc(f.text)+'</p>').join(''):sub('No facts yet.'))+
      '<hr><h3>Recent observations</h3>'+logRows(a.memory);
  }else{
    html='<form id="raw">'+row(field('Name','name',a.name,'text',24))+
      row(field('Age','age',a.age,'number')+field('Height (cm)','height',a.height,'number')+field('Weight (kg)','weight',a.weight,'number'))+
      row(area('Character description','raw',a.raw,5))+row(area('Personality & values','personality',a.personality,3))+
      row(area('Mannerisms & movement','mannerisms',a.mannerisms,2))+row(area('Example dialogue · voice reference','example',a.example,3))+
      row(check('Include card in AI context and auto-fill','include',a.include))+
      row(check('Share this card with characters who can see me','publicCard',a.publicCard))+
      sub('Keep secrets in Memory. Shared cards can be read in full, even from behind.')+row(submit('Save character'))+'</form>';
  }
  dialog(identity(state,a),'UserRound',html,tabs);
  if(tab===4){
    $('[name=raw]').maxLength=6000;
    for(const k of ['personality','mannerisms','example'])$('#raw').elements[k].maxLength=1200;
  }
  if(tab===2)wireWardrobe(panel,a,c.clothes,esc);
  if(tab===1){
    const sel=$('[name=other]');
    if(!sel.value){$('#bonds').textContent='No other characters in this world.';return}
    sel.onchange=()=>{
      const other=sel.value,key='bond:'+other,values=relation(a,other).slice();
      $('#bonds').innerHTML=dimensions.map((name,i)=>'<div class="meter"><span>'+name+'</span>'+
        '<input aria-label="'+name+'" type="range" min="0" max="100" value="'+values[i]+'">'+
        '<input aria-label="'+name+' value" type="number" min="0" max="100" value="'+values[i]+'"></div>').join('')+
        (activeDirector()?'<details class="vFold"><summary>Which scores guide AI decisions?</summary><div>'+
          dimensions.map(name=>check(name,'use'+name,!a.life?.disabled?.[name+':'+other])).join('')+'</div></details>'+
          traitRows(state,a,'feelings',other,true).map(({d,value,enabled})=>'<p><strong>'+esc(d.name)+' · '+value+(enabled?'':' · Off')+'</strong><br><small>'+esc(meaning(d))+'</small></p>').join('')+
          row(btn('trait:'+id+':feelings:'+other,'Custom feelings'))+sub('0 = absent, 100 = intense. Friendship drives warmth, Trust encourages disclosure, Respect favors deference, Attraction draws interest, Fear encourages caution, Resentment drives resistance and Familiarity signals shared history. V2 sends scores for seen and heard people when Relationships is on.'):'')+
        row(check('Lock this relationship','bondLock',a.locked[key]))+
        sub('Changes save immediately. These values guide how this character speaks to and acts around the selected person. The reverse relationship is separate.');
      for(const [i,el] of [...panel.querySelectorAll('.meter')].entries()){
        const [slider,num]=el.querySelectorAll('input');
        const update=()=>{
          values[i]=+slider.value;num.value=slider.value;
          const prior=capture(state,[a]),group='bond:'+a.id+':'+other+':'+i;
          a.relations[other]=values.slice();changes(state,prior,'Manual edit',undefined,group);save(group);
        };
        slider.oninput=update;
        num.oninput=()=>{if(num.value!==''){slider.value=num.value;update()}};
        num.onblur=update;
      }
      if(activeDirector())for(const name of dimensions){
        $('[name=use'+name+']').onchange=e=>{
          const key=name+':'+other,disabled=(a.life??={}).disabled??={};
          if(e.target.checked)delete disabled[key];
          else disabled[key]=true;
          save();
        };
      }
      $('[name=bondLock]').onchange=e=>{a.locked[key]=e.target.checked;save()};
    };sel.onchange();
  }
  if(tab===3){
    $('[name=pins]').maxLength=2000;
    $('#longterm').onsubmit=e=>{e.preventDefault();a.pins=e.target.elements.pins.value;commit();profile(id,3)};
  }
  if(tab===4)$('#raw').onsubmit=e=>{
    e.preventDefault();
    const d=Object.fromEntries(new FormData(e.currentTarget));
    if(!d.name.trim()||['age','height','weight'].some(k=>d[k]&&!(+d[k]>0&&+d[k]<1000))){
      $('.error').textContent='Check the name and numeric values.';return;
    }
    Object.assign(a,d,{name:d.name.trim(),include:!!d.include,publicCard:!!d.publicCard});
    commit();profile(id);
  };
}
function editPerson(id,section){
  const a=state.people[id],identity=section==='profile';
  const html=identity?row(field('Name','name',a.name,'text',24))+row(field('Age','age',a.age,'number')+field('Height (cm)','height',a.height,'number')+field('Weight (kg)','weight',a.weight,'number')):
    row(field('Mind','mood',a.mood))+row(area('Goal','goal',a.goal,3))+row(area('Motivation','motivation',a.motivation,3));
  form(a.name,'Pencil',html,d=>{
    if(identity&&(!d.name.trim()||['age','height','weight'].some(k=>d[k]&&!(+d[k]>0&&+d[k]<1000))))throw Error('Check the name and numeric values.');
    const prior=capture(state,[a]);
    Object.assign(a,d);changes(state,prior);commit();profile(id,identity?0:1);
  });
}
async function autoFill(id,section){
  const a=state.people[id];
  if(a.locked[section]){$('.error').textContent='Automatic updates are locked.';return}
  const marker=$('.error');
  if(!configured(config)){marker.textContent='Choose a model in Settings.';return}
  if(marker.dataset.loading)return;
  marker.dataset.loading='1';marker.textContent='Asking the model…';
  const abort=new AbortController();
  const stop=()=>abort.abort();
  panel.addEventListener('close',stop,{once:true});
  const snapshot=structuredClone(a);
  try{
    const count=await fill(config,state,snapshot,section,abort.signal);
    if(!marker.isConnected||abort.signal.aborted)return;
    if(count){Object.assign(a,snapshot);commit();profile(id,section==='clothes'?2:0)}
    $('.error').textContent=count?count+' fields filled.':'No new matches.';
  }catch(err){marker.textContent=errorMessage(err)}
  finally{delete marker.dataset.loading;panel.removeEventListener('close',stop)}
}
const effectTime=(effect,n)=>effect.infinite?'∞ Infinite':n+(n===1?' turn':' turns');
function effectFields(defaults){
  const label=defaults?'Default turns':'Remaining turns',name=defaults?'duration':'left';
  const help=defaults?'New applications last until manually removed. Existing effects keep their own timers.':
    'Keep this effect until you remove it. Switch off to resume the timer.';
  return '<label class="scopeControl"><span><strong>Infinite</strong><small>'+help+
    '</small></span><input name="infinite" role="switch" type="checkbox" aria-label="Infinite"></label>'+
    row('<label>'+label+'<input type="number" name="'+name+'" min="1" max="9999" step="1" inputmode="numeric" required></label>');
}
function setEffectTime(effect){
  const toggle=$('[name=infinite]'),turns=$('#panel [name=left],#panel [name=duration]');
  turns.value=effect.left??effect.duration??4;
  toggle.checked=!!effect.infinite;
  toggle.onchange=()=>{turns.disabled=toggle.checked};
  toggle.onchange();
}
function readEffectTime(){
  const turns=$('#panel [name=left],#panel [name=duration]');
  // Disabled inputs are absent from FormData. Keep the dormant timer on save.
  const n=turns.valueAsNumber;
  if(Number.isInteger(n)&&n>=1&&n<=9999)return n;
  if(turns.disabled)return 4;
  throw Error('Duration must be 1–9999 turns.');
}
function editEntry(id,kind,which){
  const a=state.people[id],defs=state.catalog[kind],gear=kind==='clothes',perk=kind==='perks';
  const current=gear?a.gear[which]:a[kind].find(e=>e.id===which)?.id;
  const old=!gear&&a[kind].find(e=>e.id===current);
  const body=which==='physical'||!!defs[current]?.body;
  const valid=Object.entries(defs).filter(([k,o])=>gear?o.slot===which:
    (!perk||!!o.body===body)&&(current?k===current:!a[kind].some(e=>e.id===k)));
  if(!valid.length)return dialog(catalogs[kind],'BookOpen',sub('No more entries to add.')+row(btn('book:'+kind,'Open catalog')+btn('person:'+id+':'+(body||gear?2:0),'Back')));
  const pairs=valid.map(([k,o])=>[k,o.name]);
  form(gear?slots[which]:catalogs[kind],'Pencil',row(select('Item','item',pairs,current))+'<div id="hint"></div>'+
    (perk?row(select('Mode','mode',modes.map(m=>[m,m]),old?.mode)+select('Tier','tier',tiers.map((t,i)=>[i+1,t]),old?.tier))+
      sub('Active means accepted. Hidden means unconscious. Resisted means consciously opposed.'):
      gear?row(check('Visible even under another layer (*)','exposed',!!current&&a.exposed?.[which]===current)):effectFields(false))+
    (current?row(btn('remove:'+id+':'+kind+':'+which,'Remove','danger')):''),d=>{
      if(gear){
        a.gear[which]=d.item;a.exposed??={};
        if(d.exposed)a.exposed[which]=d.item;else delete a.exposed[which];
      }
      else if(perk){
        const val={id:d.item,mode:d.mode,tier:defs[d.item].levels.length?+d.tier:1};
        if(old)Object.assign(old,val);else a.perks.push(val);
      }else{
        const left=readEffectTime();
        if(old)Object.assign(old,{left,infinite:!!d.infinite});
        else addEffect(state,a,d.item,left,!!d.infinite);
      }
      commit();profile(id,body||gear?2:0);
    },gear?'Equip':'Save');
  if(gear)$('#panel form [data-do=close]').dataset.do='person:'+id+':2';
  const item=$('[name=item]'),tier=$('[name=tier]');
  item.onchange=()=>{
    const def=defs[item.value];
    if(gear){
      const visible=$('[name=exposed]').checked||visibleSlot({...a,exposed:{}},which);
      const preview={...a,gear:{...a.gear,[which]:item.value},exposed:{...a.exposed,[which]:$('[name=exposed]').checked?item.value:null}};
      $('#hint').innerHTML='<div class="tryOn"><img alt="On character" src="'+paperDoll(preview,defs)+'"><div class="clothingDetail"><img alt="" src="'+itemSprite(which,item.value,def)+'">'+
        '<div><strong>'+esc(def.name)+'</strong><small>'+esc(def.desc)+'</small><span>'+
        icon(visible?'Eye':'EyeOff',14)+(visible?'Visible to others':'Covered layer')+(item.value===current?' · Equipped':'')+'</span></div></div></div>';
      return;
    }
    if(tier)tier.parentElement.hidden=!def.levels.length;
    $('#hint').textContent=def.desc+(tier&&def.levels.length?'\n'+def.levels[tier.value-1]:'');
    if(kind==='effects')setEffectTime(old||def);
  };
  if(gear)$('[name=exposed]').onchange=item.onchange;
  if(tier)tier.onchange=item.onchange;
  item.onchange();
}
function removeEntry(id,k,v){
  const a=state.people[id];
  if(k==='clothes'){delete a.gear[v];if(a.exposed)delete a.exposed[v]}else a[k]=a[k].filter(e=>e.id!==v);
  commit();profile(id,k==='clothes'||state.catalog[k][v]?.body?2:0);
}
function ongoing(){
  dialog('Active actions','Hand',list(sessions(state,player()).map((pair,i)=>{
    const other=pair.ids.find(id=>id!==state.controlled);
    return row('<span class="grow">'+esc(pair.name)+' · '+esc(state.people[other]?.name||'Self')+' · '+pair.turns+'</span>'+btn('stopOne:'+i,'End'));
  }).join('')||sub('No ongoing actions.'))+row(btn('book:actions','Start another')));
}
function useAction(definition,who){
  if(!definition||editing)return;
  const candidates=shownCast().filter(b=>b!==player());
  const solo=definition.self||who===state.controlled||!candidates.length;
  form(definition.name,'Hand',sub(esc(definition.desc))+
    '<p id="actionDistance"></p>'+
    row(select('Partner','partner',[...(!definition.self?candidates.map(b=>[b.id,b.name+' · '+distance(b,player())+' tiles']):[]),['self','Self']],solo?'self':who||target.value))+
    sub('Self needs no partner. Shared actions move you into range if needed.'),d=>{
      panel.close();
      turn({action:d.partner==='self'?'self':'interact',label:definition.name,definition,target:d.partner});
    },'Perform action');
  const pick=$('[name=partner]');
  pick.onchange=()=>{
    const other=state.people[pick.value];
    const label=other?distanceLabel(definition):'Self';
    $('#actionDistance').textContent=durations[definition.duration]+' · '+label;
  };
  pick.onchange();
}
function personActions(id){
  const body=Object.entries(state.catalog.actions).map(([key,o])=>btn('useAction:'+key+':'+id,
    '<div><strong>'+esc(o.name)+'</strong><small>'+durations[o.duration]+' · '+distanceLabel(o)+'</small></div>')).join('');
  dialog(id===state.controlled?'Self actions':'Actions with '+state.people[id].name,'Hand',list(body)+row(btn('book:actions','Action catalog')));
}
function discovered(){
  const choices=(state.discoveries||[]).map((o,i)=>[o,i]).filter(([o])=>!namedAction(state,o.name));
  if(!choices.length)return '';
  return '<h3>Discovered · Not saved</h3>'+sub('Try these in this game, or open a draft to edit and save it.')+
    list(choices.map(([o,i])=>'<div class="actionRow">'+btn('draftAction:'+i,
      '<div><strong>'+esc(o.name)+'</strong><small>'+durations[o.duration]+' · '+distanceLabel(o)+' · Review</small></div>')+
      btn('tryAction:'+i,'Use')+'</div>').join(''));
}
function draftAction(i){
  const o=state.discoveries[i];
  if(o)editDefinition('actions',undefined,o,undefined,o);
}
function characterIdea(brief=''){
  if(!configured(config))
    return dialog('Generate character','Sparkles',sub('Choose a provider and model in Settings first. You can also create a character manually.')+
      row(btn('settings','Settings','primary')+btn('newperson','Create manually')));
  form('Generate character','Sparkles',row(area('Describe a character','idea',brief,5))+
    sub('Only the idea and character format are sent to the selected model. Review the draft before adding it. This request may cost money.'),async d=>{
      const f=$('#panel form'),send=f.querySelector('[type=submit]'),status=$('.error');
      if(!d.idea.trim()){status.textContent='Describe a character first.';return}
      const abort=new AbortController(),stop=()=>abort.abort();
      panel.addEventListener('close',stop,{once:true});
      send.disabled=true;status.textContent='Creating character…';
      try{
        const draft=await generateCharacter(config,d.idea,abort.signal);
        if(!abort.signal.aborted&&f.isConnected)newPerson(draft,d.idea);
      }catch(err){if(!abort.signal.aborted)status.textContent='Draft failed. '+errorMessage(err)}
      finally{send.disabled=false;panel.removeEventListener('close',stop)}
    },'Generate draft');
  $('[name=idea]').maxLength=1600;
}

function scopeTag(o){
  return o.global?'<span class="scopeTag">Global</span>':'';
}
function catalog(kind='perks'){
  const defs=state.catalog[kind];
  dialog('Catalog','BookOpen',row('<input aria-label="Search" placeholder="Search catalog…" id="search">'+btn('editdef:'+kind,icon('Plus',16)+' Add','primary'))+
    row(btn('generateDef:'+kind,icon('Sparkles',16)+' Generate with AI')+
      ('<label class="defaultGlobal" title="For new entries in all four catalogs"><input name="globalDefault" type="checkbox" '+
        (localStorage.getItem(globalDefault)==='on'?'checked':'')+'>Global by default</label>'))+
    (kind==='actions'?'<div id="discover">'+discovered()+'</div>':'')+'<div class="list" id="results"></div>',tabbar(Object.entries(catalogs),kind,'book:'));
  if($('nav [data-do=book]').classList.contains('hasDraft'))$('[data-do="book:actions"]').classList.add('hasDraft');
  const toggle=$('[name=globalDefault]');
  if(toggle)toggle.onchange=()=>{
    try{localStorage.setItem(globalDefault,toggle.checked?'on':'off')}
    catch{toggle.checked=!toggle.checked;$('.error').textContent='Could not save this setting.'}
  };
  const search=$('#search');
  search.oninput=()=>{
    const matches=Object.entries(defs).filter(([,o])=>fold(o.name+' '+o.desc+' '+(o.aliases||'')).includes(fold(search.value)));
    if(kind==='actions'){
      $('#results').innerHTML=matches.map(([id,o])=>'<div class="actionRow">'+btn('editdef:actions:'+id,
        '<div class="grow"><strong style="color:'+esc(o.color)+'">'+esc(o.name)+scopeTag(o)+'</strong><small>'+durations[o.duration]+' · '+distanceLabel(o)+'</small><small>'+esc(o.desc)+'</small></div>'+icon('Pencil',15))+
        (editing?'':btn('useAction:'+id,'Use'))+'</div>').join('')||sub('No matches.');
      return;
    }
    $('#results').innerHTML=matches.map(([id,o])=>btn('editdef:'+kind+':'+id,
      (o.slot?'<img class="catalogSprite" alt="" src="'+itemSprite(o.slot,id,o)+'">':'')+
      '<div class="grow"><strong style="color:'+esc(o.color)+'">'+esc(o.name)+(o.levels?.length?' · I–V':'')+(o.slot?' · '+slots[o.slot]:'')+(kind==='effects'?' · '+effectTime(o,o.duration):'')+scopeTag(o)+'</strong><small>'+esc(o.desc)+'</small></div>'+icon('Pencil',15))).join('')||sub('No matches.');
  };search.oninput();
}
function definitionIdea(kind,brief=''){
  if(!configured(config))return dialog('Generate with AI','Sparkles',sub('Choose a provider and model in Settings first.')+
    row(btn('settings','Settings','primary')+btn('book:'+kind,'Back')));
  form('Generate · '+catalogs[kind],'Sparkles',row(area('Describe the entry you want','idea',brief,5))+
    sub('Only your idea and the catalog format are sent to '+esc(config.model||config.provider)+'. This request may cost money. You can review and edit the result before saving.'),async d=>{
      const form=$('#panel form'),status=$('.error'),send=form.querySelector('[type=submit]');
      if(!d.idea.trim()){status.textContent='Describe your idea first.';return}
      const abort=new AbortController(),stop=()=>abort.abort();
      panel.addEventListener('close',stop,{once:true});
      send.disabled=true;form.elements.idea.readOnly=true;status.textContent='Generating a draft…';
      try{
        const draft=await generateDefinition(config,kind,d.idea,abort.signal);
        if(form.isConnected&&!abort.signal.aborted)editDefinition(kind,undefined,draft,d.idea);
      }catch(err){
        if(!abort.signal.aborted)status.textContent='Draft failed. '+errorMessage(err);
      }finally{
        panel.removeEventListener('close',stop);
        send.disabled=false;form.elements.idea.readOnly=false;
      }
    },'Generate draft');
  $('[name=idea]').maxLength=1600;
}
function distanceFields(o){
  const {minDistance,maxDistance}=distances(o);
  const input=(label,name,value,min)=>'<label>'+label+'<input type="number" name="'+name+'" min="'+min+'" step="1" inputmode="numeric" required value="'+esc(value)+'"></label>';
  return '<div id="distanceFields">'+row(input('Min distance','minDistance',minDistance,0)+
    input('Max distance','maxDistance',maxDistance,1))+
    sub('Count horizontal and vertical tiles together. Both limits count. Set them equal for an exact distance.')+'</div>';
}
function editDefinition(kind,id,draft,brief,source){
  const defs=state.catalog[kind],o=draft||defs[id]||{color:'#eac37d',duration:4},perk=kind==='perks';
  const review=draft?row('<strong class="grow">'+(source?'Discovered':'AI draft')+' · Not saved</strong>'+(brief?btn('reviseIdea','Revise idea'):'')):'';
  const share=!!o.global||!id&&localStorage.getItem(globalDefault)==='on';
  const sharing='<label class="scopeControl"><span><strong>Global</strong><small>'+
    (o.global?'Edits apply to all worlds. Switch off to stop sharing and keep a local copy.':'Share this definition with all worlds and saves in this browser.')+
    '</small></span><input name="global" type="checkbox" role="switch" aria-label="Global" '+(share?'checked':'')+'></label>';
  form(catalogs[kind],'BookOpen',review+row(field('Name','name',o.name,'text',kind==='actions'?44:40)+field('Color','color',kind==='clothes'?dyeOf(id,o):o.color,'color'))+
    row(area('Description','desc',o.desc,3))+sharing+(perk?row(check('Physical trait','body',o.body)+check('Tiered','leveled',o.levels?.length))+
      '<div id="levels" class="list">'+tiers.map((t,i)=>field('Tier '+t,'l'+i,o.levels?.[i],'text',180)).join('')+'</div>':
      kind==='actions'?row(select('Duration','duration',Object.entries(durations),o.duration))+row(check('Self · no partner','self',o.self))+
        distanceFields(o)+row(field('Chat triggers · comma separated','aliases',o.aliases,'text',240))+
        (!editing&&!id?row(check('Also add to future games in this world','future',false)):''):
      kind==='effects'?effectFields(true):
      row(select('Clothing slot','slot',Object.entries(slots),o.slot)+select('Appearance','cut',[],0))+
        '<div class="cutPreview"><img alt="Clothing sprite"><small>Changes the sprite in Outfit and on the map.</small></div>'),d=>{
      const key=id||crypto.randomUUID();
      const def={name:d.name.trim(),desc:d.desc.trim(),color:d.color};
      if(!def.name||!def.desc)throw Error('Name and description are required.');
      if(perk){
        def.body=!!d.body;def.levels=d.leveled?tiers.map((_,i)=>d['l'+i].trim()):[];
        if(def.levels.some(v=>!v))throw Error('Describe each tier.');
      }else if(kind==='actions'){
        const entry={...def,self:!!d.self,duration:d.duration,minDistance:+d.minDistance,maxDistance:+d.maxDistance,aliases:d.aliases};
        const staging={catalog:{actions:{...defs}},discoveries:state.discoveries};
        saveAction(staging,key,entry,source);
        if(d.future&&!d.global&&!editing&&!id){
          const design=archive.design(selected);
          if(namedAction(design,entry.name))throw Error('Already in this world’s starting catalog. Uncheck future games or rename the action.');
          saveAction(design,key,entry);
          archive.saveDesign(selected,design);
        }
        archive.shared.set(state,kind,key,staging.catalog.actions[key],!!d.global);
        state.discoveries=staging.discoveries;
        commit();return catalog(kind);
      }else if(kind==='effects'){
        def.duration=readEffectTime();
        if(d.infinite)def.infinite=true;
      }else{
        if(o.slot&&d.slot!==o.slot&&Object.values(state.people).some(a=>a.gear[o.slot]===id))throw Error('Unequip this item before moving its slot.');
        def.slot=d.slot;def.cut=+d.cut;
      }
      archive.shared.set(state,kind,key,def,!!d.global);
      commit();catalog(kind);
    },draft?'Save to catalog':'Save');
  if(kind==='effects')setEffectTime(o);
  if(kind==='actions'){
    $('[name=desc]').maxLength=500;
    const solo=$('[name=self]'),limits=$('#distanceFields');
    solo.onchange=()=>{
      limits.hidden=solo.checked;
      for(const input of limits.querySelectorAll('input'))input.disabled=solo.checked;
    };
    solo.onchange();
    const scope=$('[name=global]'),future=$('[name=future]');
    if(future){
      scope.onchange=()=>{future.disabled=scope.checked;future.closest('.row').hidden=scope.checked};
      scope.onchange();
    }
  }
  if(kind==='clothes'){
    const slot=$('[name=slot]'),cut=$('[name=cut]'),color=$('[name=color]');
    const refresh=()=>$('.cutPreview img').src=itemSprite(slot.value,id,{color:color.value,cut:+cut.value});
    slot.onchange=()=>{
      cut.innerHTML=options(Object.entries(cuts[slot.value]),o.slot===slot.value?cutOf(id,o):0);
      refresh();
    };
    cut.onchange=color.oninput=refresh;
    slot.onchange();
  }
  if(brief)$('[data-do=reviseIdea]').onclick=()=>definitionIdea(kind,brief);
  if(perk){
    const toggle=$('[name=leveled]');
    toggle.onchange=()=>$('#levels').hidden=!toggle.checked;toggle.onchange();
  }
}

// Entering the menu never creates or overwrites a playthrough.
try{showMenu()}
catch(err){lobby.textContent='Could not load your worlds. '+err.message}
