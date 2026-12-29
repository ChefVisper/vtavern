import {audible,formatPart,parseLine,remember} from './roleplay.js';
import {facial,mainId} from './scene.js';
import {invitation} from './rooms.js';
import {interruption} from './interactions.js';

// A piece of dialogue can have copies in several memories, and may still
// be waiting for a reply. Match by event rather than by its visible text.
export function queuePart(s,line,part){
  (line.events??=[]).push({id:part.id,text:part.text,kind:part.kind,pov:part.pov??mainId(s)});
  const field=part.kind==='say'?'speech':'actions';
  line[field]=((line[field]||'')+' '+part.text).trim().slice(-2400);
  const directive=interruption(part.text),room=invitation(s,part.text);
  if(directive||room){
    line.directive=directive||'visit';
    line.room=directive?undefined:room.name;
  }
}
function matches(a,b){
  return a.turn===b.turn&&a.from===b.from&&a.kind===b.kind&&a.text===b.text;
}
export function indexLog(s){
  if(!s.log.some(e=>!e.id))return;
  for(const entry of s.log)entry.id||=++s.sequence;
  for(const actor of Object.values(s.people)){
    let limit=s.log.length;
    for(let j=actor.memory.length-1;j>=0;j--){
      const e=actor.memory[j];
      if(e.id)continue;
      for(let k=limit-1;k>=0;k--)if(matches(s.log[k],e)){
        e.id=s.log[k].id;limit=k;break;
      }
    }
    const line=s.pending[actor.id];
    if(line&&!line.events){
      line.events=actor.memory.filter(e=>e.turn===s.turn&&e.from===line.from&&e.to===actor.id&&
        (e.kind==='say'?line.speech:line.actions)?.includes(e.text)).map(({id,text,kind})=>({id,text,kind}));
    }
  }
}
export function changeLine(s,id,text){
  const entry=s.log.find(e=>e.id===id);
  if(!entry)throw Error('This line is no longer available.');
  const remove=text===null;
  if(!remove&&(!text?.trim()||text.length>4000))throw Error('Enter a line of up to 4000 characters.');
  const value=text?.trim(),previous=entry.text;
  for(const a of Object.values(s.people)){
    forgetLinked(a,new Set([id]));
    const memory=a.memory.find(e=>e.id===id);
    const forget=remove||memory?.backView&&facial(value);
    if(memory){
      if(forget&&entry.audience)entry.audience=entry.audience.filter(x=>x!==a.id);
      if(forget)a.memory=a.memory.filter(e=>e!==memory);
      else memory.text=value;
    }
    const quote=entry.name+' said “'+previous+'”';
    a.facts=a.facts.filter(f=>{
      if(f.sources?.includes(id))return false;
      if(f.event!==id&&!(f.event==null&&f.turn===entry.turn&&f.text===quote.slice(0,220)))return true;
      if(remove)return false;
      f.text=(entry.name+' said “'+value+'”').slice(0,220);return true;
    });
    const pending=s.pending[a.id];
    if(!pending?.events?.some(e=>e.id===id))continue;
    const next={from:pending.from,directed:pending.directed,speech:'',actions:''};
    for(const part of pending.events){
      if(part.id!==id)queuePart(s,next,part);
      else if(!forget)queuePart(s,next,{...part,text:value});
    }
    if(next.events?.length)s.pending[a.id]=next;
    else delete s.pending[a.id];
  }
  if(remove)s.log=s.log.filter(e=>e!==entry);
  else entry.text=value;
}
// The editor deals in whole messages. Rewrite the corresponding delivery
// records in place. Never replay a command, roll hearing again or contact AI.
export function replaceMessage(s,group,text){
  const first=group[0],raw=text.trim();
  if(!raw)throw Error('Enter a message or use Delete message.');
  if(raw===group.map(formatPart).join(' '))return;
  const parsed=first.from?parseLine(raw):[{kind:'scene',text:raw}];
  if(!parsed.length)throw Error('Enter a message.');
  const ids=new Set(group.map(e=>e.id));
  if(parsed.length>180)throw Error('Keep the message within 180 parts.');
  const fresh=parsed.map(part=>({...first,...part,at:group.at(-1).at,id:++s.sequence,batch:first.batch??first.id}));
  if(first.audience)for(const e of fresh){
    // Keep historical readers even after the short NPC observation queue rolls over.
    e.audience=[...new Set(group.filter(old=>audible(old.kind)===audible(e.kind)&&
      (audible(e.kind)||!facial(e.text)||facial(old.text))).flatMap(old=>old.audience||[]))];
  }
  const replace=(list,items)=>{
    const index=list.findIndex(e=>ids.has(e.id));
    if(index<0)return list;
    return [...list.slice(0,index),...items,...list.slice(index).filter(e=>!ids.has(e.id))];
  };
  for(const a of Object.values(s.people)){
    forgetLinked(a,ids);
    const seen=a.memory.filter(e=>ids.has(e.id));
    const line=s.pending[a.id];
    const waiting=line?.events?.some(e=>ids.has(e.id));
    const quotes=group.filter(e=>e.kind==='say').map(e=>(e.name+' said “'+e.text+'”').slice(0,220));
    let quoted=false;
    a.facts=a.facts.filter(f=>{
      if(f.sources?.some(id=>ids.has(id)))return false;
      if(ids.has(f.event)||f.event==null&&f.turn===first.turn&&quotes.includes(f.text)){
        quoted=true;return false;
      }
      return true;
    });
    if(!seen.length&&!waiting&&!quoted)continue;
    const delivered=[];
    for(const e of fresh){
      const channel=audible(e.kind);
      const evidence=seen.find(old=>audible(old.kind)===channel);
      const queued=line?.events?.some(old=>ids.has(old.id)&&audible(old.kind)===channel);
      // Preserve the original audience per channel. Editing a line heard
      // through a wall must never grant a view through that wall.
      if(a.id!==first.from&&!evidence&&!queued&&!(quoted&&e.kind==='say'))continue;
      if(!channel&&evidence?.backView&&facial(e.text))continue;
      if(e.audience&&!e.audience.includes(a.id))e.audience.push(a.id);
      const {batch,audience,at,...memory}=e;
      if(evidence?.backView)memory.backView=true;
      delivered.push(memory);
      if(quoted&&e.kind==='say')remember(a,e.name+' said “'+e.text+'”',e.turn,{event:e.id,from:e.from});
    }
    a.memory=replace(a.memory,delivered).slice(-32);
    if(waiting){
      const next={from:line.from,directed:line.directed,speech:'',actions:''};
      for(const part of replace(line.events,delivered)){
        if(part.kind==='say'||part.kind==='act')queuePart(s,next,part);
      }
      if(next.events?.length)s.pending[a.id]=next;
      else delete s.pending[a.id];
    }
  }
  s.log=replace(s.log,fresh).slice(-180);
}

function forgetLinked(a,ids){
  for(const key of ['thoughts','memories']){
    if(a.life?.[key])a.life[key]=a.life[key].filter(e=>!e.sources?.some(id=>ids.has(id)));
  }
}
