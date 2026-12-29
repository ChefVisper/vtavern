import {traitRows,setTrait,meaning} from './traits.js';
import {dimensions} from './world.js';
import {drafts} from './drafting.js';
import {prefKey,settings,preset,limits,rates,switches,kinds,axes,baseDNA,clamp,blockLimit} from './director.js';
import {variables,core,contract} from './composer.js';
import {zones} from './rooms.js';
import {bag,reachable,transfer} from './life.js';

const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(key,label,title=label)=>'<button type="button" data-tool="'+key+'" title="'+esc(title)+'" aria-label="'+esc(title)+'">'+label+'</button>';
const fold=(title,html,open=false)=>'<details class="vFold" '+(open?'open':'')+'><summary>'+title+'</summary><div>'+html+'</div></details>';
const input=(key,label,value,min=0,max=100)=>'<label>'+esc(label)+'<input type="number" data-key="'+key+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>';
const text=(key,label,value='',size=200)=>'<label>'+esc(label)+'<input data-key="'+key+'" maxlength="'+size+'" value="'+esc(value)+'"></label>';
const check=(key,label,state)=>'<label class="check"><input data-key="'+key+'" type="checkbox" '+(state?'checked':'')+'>'+esc(label)+'</label>';
const select=(key,label,all,current)=>'<label>'+label+'<select data-key="'+key+'">'+Object.entries(all).map(([k,v])=>'<option value="'+esc(k)+'" '+(k===current?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></label>';
const grid=html=>'<div class="vGrid">'+html+'</div>';
const list=(root,sel)=>[...root.querySelectorAll(sel)];
function read(root){
  const values={};
  for(const el of list(root,'[data-key]')){
    const value=el.value.trim();
    values[el.dataset.key]=el.type==='checkbox'?el.checked:el.type==='number'?clamp(parseInt(value),+el.min,+el.max,+el.defaultValue):value;
  }
  return values;
}
function get(key,base){
  try{return JSON.parse(localStorage.getItem(key))??base}catch{return base}
}
export const loadDirector=()=>settings(get(prefKey,{}));
const customKey=prefKey+':profiles';
function block(b){
  const custom=b.id.startsWith('custom');
  return '<div class="vBlock" data-block="'+b.id+'"><div class="vLine">'+check('on',b.label,b.on)+
    button('up','↑','Move up')+button('down','↓','Move down')+button('edit','✎','Edit block')+'</div><div hidden class="vEdit">'+
    (custom?text('label','Block name',b.label,48):'')+
    '<textarea data-key="text" aria-label="Instructions" rows="4" maxlength="4000">'+esc(b.text)+'</textarea>'+
    (custom?button('delete','Remove block'):'')+'</div></div>';
}
function controls(c){
  const nums=keys=>grid(keys.map(k=>input(k,limits[k][0],c[k],limits[k][1],limits[k][2])).join(''));
  const flags=keys=>grid(keys.map(k=>check(k,switches[k],c.flags[k])).join(''));
  const budget=select('mode','Scheduling',{hybrid:'Hybrid · events and idle decisions',economy:'Economy · player interactions',full:'Full AI · every eligible NPC within limits'},c.mode)+
    '<p>Each response can cost money. Background responses count toward the total. Parallel actors see the same starting scene.</p>'+
    check('aiOnWait',switches.aiOnWait,c.flags.aiOnWait)+
    '<p>When you wait, let one awake NPC continue the scene even during an idle cooldown or in Economy. This can cost one request within your limits. Switch off for local waits.</p>'+
    nums(['calls','background','parallel','interval','input','output','round','recall','historySize'])+
    '<p>0 total tokens means no extra round cap. Input is estimated. Parameters and model limits still apply. Full AI needs enough background slots.</p>';
  const needs=nums(['threshold','speed'])+'<p>Enable each need separately. Set points gained per game hour. Higher scores mean greater discomfort.</p>'+
    Object.keys(rates).map(k=>'<div class="vRate">'+check(k,switches[k],c.flags[k])+input('rate_'+k,'Per hour',c.rates[k])+'</div>').join('');
  const blocks='<p>Switch context and behavior on or off. Arrows change instruction order. Edit with the pencil. Core rules and the output format stay fixed.</p>'+
    '<p>Location &amp; zones separates the current tile from travel plans. Visual context controls all three map layers. Items are visible props, Ground blocks describe nearby terrain and Structure blocks include walls, windows and door states. Inventory covers carried items.</p>'+
    fold('Core rules · locked','<p>'+esc(core)+'</p>')+'<div id="vBlocks">'+c.blocks.map(block).join('')+'</div>'+
    button('add','+ Custom block')+fold('Output · locked','<p>'+esc(contract)+'</p>')+
    fold('Template variables','<p>Use inside editable blocks. Templates expand in the scene message after filtering.</p><code>'+variables.map(v=>'{{'+v+'}}').join(' ')+'</code>');
  return fold('Prompt manager',blocks)+fold('Behavior & realism',nums(['realism','detail','speech','drive'])+
    flags(['initiative','autopilot','staged','climateEffects','modifiers','mood','bonds','effects'])+
    select('climate','Weather when enabled',{auto:'Automatic · 3-hour periods',clear:'Clear',rain:'Rain',storm:'Storm',snow:'Snow',fog:'Fog'},c.climate)+
    '<p>Local routines move idle NPCs toward scheduled rooms or urgent needs. Enable multi-turn cooking to prepare, cook and serve over three turns.</p>')+
    fold('Needs & rates',needs)+fold('Memory filters',flags(['journal','pinned','gossip',...kinds])+'<p>Filters affect future recall. Switching a feature off keeps its saved data.</p>')+
    fold('Performance & token budgets',budget);
}
function inspector(records){
  if(!records.length)return '<p>No turns recorded in this session.</p>';
  return select('trace','Character and turn',Object.fromEntries(records.map((r,i)=>[i,'Turn '+r.turn+' · '+r.name+' · '+(r.local||r.resolved||'AI')])), '0')+
    '<div id="vTrace"></div>';
}
function trace(r){
  const {body,view,local,latencyMs,inputTokens,outputTokens,tokens,output,trimmed,corrected,response,validation,resolved,before,after,delivered}=r;
  const section=(label,obj)=>fold(label,'<pre>'+esc(JSON.stringify(obj,null,2))+'</pre>');
  const changes=Object.fromEntries(Object.keys({...before,...after}).filter(k=>JSON.stringify(before?.[k])!==JSON.stringify(after?.[k])).map(k=>[k,[before?.[k],after?.[k]]]));
  return '<p>'+esc(local||resolved+' · '+validation)+'<br>'+(!body?'Local · no request':(latencyMs??'–')+' ms · '+(inputTokens??'~'+tokens)+' in · '+(outputTokens??output+' max')+' out'+(trimmed?' · trimmed':'')+(corrected?' · corrected '+esc(corrected):''))+'</p>'+
    (view?section('Perception & context',view)+section('Sent request',body)+section('Model response',response):'')+
    section('State changes',changes)+(delivered?section('Scene log',delivered):'');
}
export function directorEditor(form,initial,records){
  const root=form.querySelector('#director'),version=form.elements.engineVersion;
  let profiles=get(customKey,[]),draft=initial;
  if(!Array.isArray(profiles))profiles=[];
  root.innerHTML='<div class="vHero"><strong>V2 · Director</strong><p>Customize this device across worlds. Characters → Mind holds personal settings.</p></div>'+
    '<div class="vProfiles"></div><div id="vControls"></div>'+
    fold('AI Inspector',check('inspector','Record recent decisions',draft.flags.inspector)+
      '<p>Private details · last 16 decisions in this session. Saving with recording off clears the inspector.</p>'+inspector(records));
  const find=sel=>root.querySelector(sel);
  const hintMode=()=>{
    const key=find('[data-key=mode]').value;
    find('[data-key=mode]').closest('label').nextElementSibling.textContent=
      ({hybrid:'Prioritize direct requests. Idle NPCs can decide on a schedule.',economy:'Prioritize player interactions. Empty turns follow the switch below.',full:'Invite all awake NPCs within both response caps.'})[key]+
      ' Background slots count toward the total. Simultaneous requests share one snapshot and may incur charges.';
  };
  function menu(){
    const names={balanced:'Balanced',fast:'Fast',casual:'Casual',novel:'Novel',simulation:'Simulation'};
    profiles.forEach((p,i)=>names['user'+i]=p.name);
    find('.vProfiles').innerHTML='<div class="vLine">'+select('profile','Profile',names,'balanced')+button('load','Apply')+button('remove','−','Delete custom profile')+'</div>'+
      '<div class="vLine">'+text('name','Save a copy as','',40)+button('copy','Save copy')+'</div><small id="profileHint">Changes apply when you save Settings.</small>';
  }
  menu();
  const render=()=>{
    find('#vControls').innerHTML=controls(draft);
    find('[data-key=mode]').onchange=hintMode;hintMode();
  };
  let mounted=false;
  const sync=()=>{
    const v2=version.value==='2';
    form.querySelector('#legacyPrompts').hidden=v2;
    form.querySelector('#vPromptHint').hidden=!v2;
    form.elements.budget.closest('.row').hidden=v2;
    form.querySelector('#vShortcut').hidden=!v2;
    root.querySelector('.vHero p').textContent=v2?'Device-wide settings · edit personal details in Characters → Mind.':'V1 active. Select V2 in General to use these settings.';
  };
  version.onchange=sync;sync();
  function collect(){
    if(!mounted)return settings({...initial,version:+version.value});
    const fields=read(root),raw={...fields,version:+version.value,flags:{},rates:{}};
    for(const k in switches)raw.flags[k]=fields[k];
    for(const k in rates)raw.rates[k]=fields['rate_'+k];
    raw.blocks=list(root,'.vBlock').map(el=>({id:el.dataset.block,...read(el)}));
    return settings(raw);
  }
  const traceSelect=find('[data-key=trace]');
  if(traceSelect){
    traceSelect.onchange=()=>find('#vTrace').innerHTML=trace(records[+traceSelect.value]);
    traceSelect.closest('details').addEventListener('toggle',()=>{
      if(traceSelect.closest('details').open)traceSelect.onchange();
    });
  }
  root.onclick=e=>{
    const tool=e.target.closest('[data-tool]')?.dataset.tool;
    if(!tool)return;
    const el=e.target.closest('.vBlock'),group=find('#vBlocks'),name=find('[data-key=name]').value.trim(),key=find('[data-key=profile]').value;
    const index=key.startsWith('user')?Number(key.slice(4)):-1;
    const hint=msg=>find('#profileHint').textContent=msg;
    if(tool==='up'&&el.previousElementSibling)el.previousElementSibling.before(el);
    if(tool==='down'&&el.nextElementSibling)el.nextElementSibling.after(el);
    if(tool==='edit'){const box=el.querySelector('.vEdit');box.hidden=!box.hidden}
    if(tool==='delete')el.remove();
    if(tool==='add'&&group.children.length<blockLimit){
      group.insertAdjacentHTML('beforeend',block({id:'custom'+Date.now(),label:'Custom',text:'',on:true}));
      group.lastElementChild.querySelector('.vEdit').hidden=false;
      group.lastElementChild.querySelector('input[data-key=label]').focus();
    }
    if(tool==='load'){
      draft=index>=0?settings(profiles[index].data):preset(key);
      find('[data-key=inspector]').checked=draft.flags.inspector;
      render();hint('Profile applied to draft. Save Settings to keep it.');
    }
    if(tool==='copy'){
      if(!name||profiles.length>=16||profiles.some(p=>p.name===name))return hint('Use a unique name. Maximum 16 profiles.');
      profiles.push({name,data:collect()});menu();find('[data-key=profile]').value='user'+(profiles.length-1);hint('Copy added. Save Settings to keep it.');
    }
    if(tool==='remove'&&index>=0){profiles.splice(index,1);menu();hint('Removed from draft. Cancel Settings to undo.')}
  };
  root.addEventListener('change',e=>{
    if(e.target.dataset.key==='label')e.target.closest('.vBlock').querySelector('.check').lastChild.textContent=e.target.value.trim()||'Custom';
  });
  return {collect,open(){
    if(!mounted){render();mounted=true}
  },save(){
    const c=collect();
    if(mounted)localStorage.setItem(customKey,JSON.stringify(profiles));
    if(mounted||initial.version!==c.version)localStorage.setItem(prefKey,JSON.stringify(c));
    return c;
  }};
}

const draft=kind=>text('idea_'+kind,'Idea for AI (optional)','',400)+'<button type="button" data-draft="'+kind+'">Draft with AI</button> <small role="status"></small>';
export function characterEditor(s,a,c,{form,finish,playing,config}){
  const hint=key=>c.on[key]?'':'<p>Disabled in V2 settings. Changes are stored for later.</p>';
  const life=a.life||{};
  const dna=Object.entries(axes).map(([k,[low,high]])=>'<div class="vSlot"><label class="vAxis">'+esc(k)+'<output>'+baseDNA(a,k)+'</output>'+
    '<input data-key="dna_'+k+'" type="range" min="0" max="100" value="'+baseDNA(a,k)+'"><small>'+low+' ↔ '+high+'</small></label>'+check('dnaOn_'+k,'Use in decisions',!life.disabled?.[k])+'</div>').join('');
  const pressures={hunger:'Seek food',thirst:'Find a drink',fatigue:'Rest or sleep',hygiene:'Wash up',loneliness:'Find company',boredom:'Seek stimulation',bladder:'Find a toilet',discomfort:'Sit or rest',stress:'Seek relief',privacy:'Find solitude'};
  const extras=kind=>traitRows(s,a,kind,undefined,true).map(({id,d,value,enabled})=>
    '<div class="vSlot">'+grid(input('value_'+id,d.name,Math.round(value))+check('on_'+id,'Enabled',enabled))+'<small>'+esc(meaning(d))+'</small></div>').join('');
  const levels=grid(Object.keys(rates).map(k=>'<div>'+input('need_'+k,switches[k],Math.round(life.needs?.[k]??20))+'<small>'+esc(pressures[k])+' · '+(c.flags[k]?'+'+c.rates[k]+'/h':'off')+'</small></div>').join(''));
  const options=Object.fromEntries(zones(s,a.node).map(r=>[r.name,r.name]));
  const rows=(life.schedule||[]).concat({}).map((r,i)=>'<div class="vSlot">'+text('task'+i,'Activity',r.task,100)+
    grid(input('start'+i,'From hour',r.start??8,0,23)+input('end'+i,'Until',r.end??10,0,24))+
    select('room'+i,'Destination',{'':'Stay nearby',...options},r.room)+'</div>').join('');
  const log=(life.thoughts||[]).map((t,i)=>'<div class="vSlot">'+text('t'+i,'Turn '+t.turn,t.text,300)+
    grid(check('show'+i,'Enabled',t.enabled!==false)+check('drop'+i,'Delete',false))+'</div>').reverse().join('');
  const notes=(life.memories||[]).map((m,i)=>'<div class="vSlot">'+text('m'+i,m.kind+' · '+(m.source||'self'),m.text,240)+
    grid(input('imp'+i,'Importance',m.importance??40)+input('conf'+i,'Confidence',m.confidence??100)+
    check('keep'+i,'Enabled',m.enabled!==false)+check('forget'+i,'Forget',false))+'</div>').reverse().join('');
  const choices=Object.fromEntries(Object.values(s.people).filter(b=>playing&&a.id===s.controlled&&reachable(s,a,b)).map(b=>['give:'+b.id,'Give to '+b.name]));
  const items=bag(a).map((item,i)=>select('item'+i,esc(item.name),{keep:'Keep',...choices,...(playing&&a.id===s.controlled&&item.type!=='object'?{consume:'Consume'}:{}),remove:'Remove'},'keep')).join('');
  const intent=life.intent||{};
  form(a.name+' · V2','UserRound','<div id="life">'+
    '<div class="vHero"><strong>'+esc(a.name)+'</strong><p>'+esc(life.intent?.goal||a.goal||'No current goal')+'</p><small>'+bag(a).length+' items · '+(life.memories?.length||0)+' memories · '+(life.thoughts?.length||0)+' thoughts</small></div>'+
    fold('Personality DNA',hint('dna')+'<p>0 favors the left behavior. 100 favors the right. The model sees each effective score after enabled perk, mood and condition modifiers. Add custom axes from Mind.</p>'+dna+extras('dna'),true)+
    fold('Needs · current pressure',hint('needs')+'<p>0 is satisfied and 100 is urgent. All enabled pressures reach the model in priority order. 65 ranks above 64, but similar values may lead to the same choice. At '+c.threshold+' the need becomes urgent. Local routine actions can address supported needs when enabled. Rates scale with game time and speed. Add custom needs from Mind.</p>'+levels+extras('needs'))+
    fold('Personal intentions',hint('intentions')+'<p>Long is a lasting principle. The model weighs it against the current goal. It can change or abandon the short plan but cannot replace this principle.</p>'+
      text('long','Long · guiding principle',intent.long,300)+text('goal','Short-term goal',intent.goal)+text('next','Next step',intent.next)+text('private','Hidden motive',intent.private)+check('paused','Pause initiative',intent.paused)+draft('intentions'))+
    fold('Daily routine','<p>24-hour time. Overnight ranges are supported. Clear an activity to remove it. First match wins.</p>'+rows)+
    fold('Private thoughts',hint('thoughts')+'<p>Only the latest enabled thought guides the next decision. Other characters cannot hear it. Live hides other minds. Keeps 16 entries.</p>'+
      text('thought','New private thought','',300)+draft('thought')+log)+
    fold('Memories · '+(life.memories?.length||0),hint('memory')+'<p>Importance raises recall priority alongside related words, recency and place. Confidence measures belief. Below 50 is uncertain, even if important. Higher confidence breaks close ranking ties. Recall competes for '+c.recall+' tokens. Keeps 96 entries.</p>'+
      '<p>Disabled memories and disabled types are excluded from recall. Enabled types · '+esc(kinds.filter(k=>c.flags[k]).join(', ')||'none')+'</p>'+text('note','New memory','',240)+select('kind','Type',Object.fromEntries(kinds.map(k=>[k,k])),'knowledge')+
      grid(input('importance','Importance',80)+input('confidence','Confidence',100))+draft('memory')+notes)+
    fold('Inventory · '+bag(a).length,items+text('newItem','New item','',60)+select('type','Item type',{object:'Object',food:'Food',drink:'Drink'},'object')+'<p>Give items from your controlled character to an adjacent person. Up to 32 items.</p>')+'</div>',()=>{
      const d=read(document.querySelector('#life'));
      const schedule=[];
      for(let i=0;i<=(life.schedule?.length||0);i++){
        if(!d['task'+i])continue;
        const start=d['start'+i],end=d['end'+i];
        if(start===end||schedule.length>=16)throw Error('Use different hours and up to 16 routines.');
        schedule.push({task:d['task'+i],room:d['room'+i],start,end});
      }
      const old=bag(a).slice();
      if(d.newItem&&old.filter((_,i)=>d['item'+i]==='keep').length>=32)throw Error('Inventory full.');
      const recipients=new Map();
      old.forEach((item,i)=>{
        const op=d['item'+i];
        if(!op.startsWith('give:')&&op!=='consume')return;
        if(!c.on.inventory||a.effects.some(e=>e.id==='sleep'))throw Error('Enable inventory and wake up first.');
        if(op==='consume')return;
        const b=s.people[op.slice(5)],count=(recipients.get(b)??bag(b).length)+1;
        if(count>32)throw Error('Recipient inventory full.');
        recipients.set(b,count);
      });
      a.life=life;life.schedule=schedule;
      life.intent={long:d.long,goal:d.goal,next:d.next,private:d.private,paused:d.paused};
      life.dna={...life.dna,...Object.fromEntries(Object.keys(axes).map(k=>[k,+d['dna_'+k]]))};
      for(const k in axes){
        if(d['dnaOn_'+k]){if(life.disabled)delete life.disabled[k]}
        else (life.disabled??={})[k]=true;
      }
      life.needs??={};
      for(const k in rates)if(Math.round(life.needs[k])!==d['need_'+k])life.needs[k]=d['need_'+k];
      for(const kind of ['needs','dna'])for(const {id,value,enabled} of traitRows(s,a,kind,undefined,true)){
        if(d['value_'+id]!==Math.round(value)||enabled!==d['on_'+id])
          setTrait(a,kind,id,d['value_'+id]===Math.round(value)?value:d['value_'+id],undefined,d['on_'+id]);
      }
      life.thoughts=(life.thoughts||[]).flatMap((t,i)=>d['drop'+i]||!d['t'+i]?[]:[{...t,text:d['t'+i],enabled:d['show'+i]}]);
      if(d.thought){
        life.thoughts.push({turn:s.turn,at:s.sequence,text:d.thought,enabled:true});
        life.thoughts=life.thoughts.slice(-16);
      }
      life.memories=(life.memories||[]).flatMap((m,i)=>d['forget'+i]||!d['m'+i]?[]:[{...m,text:d['m'+i],enabled:d['keep'+i],importance:d['imp'+i],confidence:d['conf'+i]}]);
      if(d.note){
        life.memories.push({turn:s.turn,kind:d.kind,text:d.note,importance:d.importance,confidence:d.confidence,source:'self'});
        life.memories=life.memories.slice(-96);
      }
      old.forEach((item,i)=>{
        const [action,target]=d['item'+i].split(':');
        if(action==='remove')life.items.splice(life.items.indexOf(item),1);
        else if(action!=='keep')transfer(s,a,{action,target,item:item.id},c);
      });
      if(d.newItem)(life.items??=[]).push({id:crypto.randomUUID(),name:d.newItem,type:d.type});
      finish();
    });
  drafts(document.querySelector('#life'),config,a,{
    intentions:{long:'lasting personal principle',goal:'short-term aim',next:'one next step',private:'hidden motive'},
    thought:{thought:'one private first-person thought'},
    memory:{note:'event or claim to remember',kind:kinds.join('|'),importance:75,confidence:90}
  });
  for(const el of list(document,'#life input[type=range]'))el.oninput=()=>el.previousElementSibling.value=el.value;
}

export function traitEditor(s,a,kind,target,{form,config,shared,finish},id=''){
  const rows=traitRows(s,a,kind,target,true);
  const title={needs:'Needs',dna:'Personality DNA',feelings:'Feelings toward '+s.people[target]?.name}[kind];
  const {d,value,enabled}=rows.find(r=>r.id===id)||{d:{initial:kind==='needs'?20:50},enabled:true};
  const choose=select('custom','Choose a definition',{'':'+ New custom entry',...Object.fromEntries(rows.map(r=>[r.id,r.d.name+' · '+Math.round(r.value)+(r.d.global?' · Global':'')]))},id);
  const explain={needs:'Pressure rises with game time. The model can adjust custom needs by up to 5 per decision based on events.',
    dna:'Describe both ends of a stable tendency. The model weighs the score when choosing how to respond.',
    feelings:'This score shapes the way this person treats the selected character. AI changes are limited to 5 per decision. Relationship locks also protect custom feelings.'};
  form(a.name+' · '+title,'UserRound','<div id="life">'+choose+'<p>'+explain[kind]+'</p>'+
    text('name','Name',d.name,40)+text('desc','Meaning and effect on decisions',d.desc,240)+
    grid(text('low','At 0',d.low,90)+text('high','At 100',d.high,90))+
    grid(input('initial','Starting score',d.initial)+input('value','Current score',Math.round(value??d.initial)))+
    (kind==='needs'?input('rate','Pressure gained per game hour',d.rate??0):'')+
    check('on','Enabled here',enabled)+check('global','Global definition',d.global)+
    '<small>The definition applies to this story. Global also shares it across stories on this device. Current scores and switches are always individual.</small>'+
    draft(kind)+'</div>',()=>{
      const x=read(document.querySelector('#life'));
      const reserved=[...dimensions,...Object.keys(rates),...Object.keys(axes),...Object.getOwnPropertyNames(Object.prototype)];
      if(!x.name||!x.desc||!x.low||!x.high)throw Error('Add a name, a description and both endpoints.');
      if(reserved.some(t=>t.toLowerCase()===x.name.toLowerCase()))throw Error('Choose a different name. This one is built in.');
      const key=id||crypto.randomUUID();
      const def={name:x.name,desc:x.desc,low:x.low,high:x.high,initial:x.initial};
      if(kind==='needs')def.rate=x.rate;
      shared.set(s,kind,key,def,x.global);
      setTrait(a,kind,key,x.value,target,x.on);
      finish();
    });
  const root=document.querySelector('#life');
  root.querySelector('[data-key=custom]').onchange=e=>traitEditor(s,a,kind,target,{form,config,shared,finish},e.target.value);
  drafts(root,config,a,{[kind]:{name:'short unique name',desc:'influence on decisions',low:'behavior at 0',high:'behavior at 100',
    initial:50,value:50,...(kind==='needs'?{rate:3}:{})}});
}
