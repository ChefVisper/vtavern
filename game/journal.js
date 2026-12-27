import {facial} from './scene.js';
import {invitation} from './rooms.js';
import {interruption} from './interactions.js';

// A piece of dialogue can have copies in several memories, and may still
// be waiting for a reply. Match by event rather than by its visible text.
export function queuePart(s,line,part){
  (line.events??=[]).push({id:part.id,text:part.text,kind:part.kind});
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
    const memory=a.memory.find(e=>e.id===id);
    const forget=remove||memory?.backView&&facial(value);
    if(memory){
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
    const next={from:pending.from,speech:'',actions:''};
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
