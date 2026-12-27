import {dimensions,relation,perceives} from './world.js';

// Never render input as markup. Asterisks are optional emphasis for actions.
export function parseLine(text){
  const parts=[];
  function add(kind,value){
    value=value.trim();
    if(value)parts.push({kind,text:value});
  }
  const re=/"([^"\n]+)"|“([^”\n]+)”|\*([^*\n]+)\*/gu;
  let offset=0;
  for(const m of text.matchAll(re)){
    add('act',text.slice(offset,m.index));
    if(m[3])add('act',m[3]);else add('say',m[1]||m[2]);
    offset=m.index+m[0].length;
  }
  add('act',text.slice(offset));return parts;
}
export function remember(a,text,turn,origin={}){
  const value=String(text).trim().slice(0,220);
  if(!value||a.facts.some(f=>f.text===value))return;
  a.facts.push({turn,text:value,...origin});
  if(a.facts.length>96)a.facts.shift();
}
export function recall(a){
  const tokens=t=>new Set(t.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]);
  const cues=tokens(a.memory.slice(-4).map(e=>e.text).join(' '));
  const ranked=a.facts.map((f,i)=>({f,score:i/100+[...tokens(f.text)].filter(w=>cues.has(w)).length*2}));
  return ranked.sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.f).sort((a,b)=>a.turn-b.turn);
}
export function shiftBond(s,a,change){
  if(!change||!Object.hasOwn(s.people,change.target)||a.locked['bond:'+change.target])return false;
  const other=s.people[change.target];
  if(other===a||!perceives(s,a,other,9)||!change.delta||typeof change.delta!=='object')return false;
  const values=relation(a,other.id).slice();
  let applied=false;
  for(const [i,name] of dimensions.entries()){
    const d=change.delta[name];
    if(!Number.isInteger(d)||!d)continue;
    const next=Math.min(100,Math.max(0,values[i]+Math.max(-5,Math.min(5,d))));
    if(next!==values[i]){values[i]=next;applied=true}
  }
  if(applied)a.relations[other.id]=values;
  return applied;
}
// Models can mix visible actions and spoken lines in a single reply. The
// resulting fragments are observations, never player movement commands.
export function modelReply(v){
  const clean=value=>typeof value==='string'?value.trim().slice(0,3000):'';
  const parts=[];
  function append(kind,value){
    const text=clean(value).replace(kind==='say'?/^["“]|["”]$/g:/^\*|\*$/g,'').trim();
    if(text&&parts.length<10)parts.push({kind,text});
  }
  function mixed(raw){
    const quoted=/["“][^"”]+["”]/.test(raw);
    if(quoted){
      for(const part of parseLine(raw))append(part.kind,part.text);
    }else{
      // Accept unquoted speech between star-delimited gestures too.
      for(const chunk of raw.split(/(\*[^*]+\*)/u))append(chunk.startsWith('*')?'act':'say',chunk);
    }
  }
  if(clean(v.reply))mixed(clean(v.reply));
  else{
    // Older presets may still return act/say and an optional trailing action.
    append('act',v.act);
    const speech=clean(v.say);
    if(/\*[^*]+\*/.test(speech))mixed(speech);
    else append('say',speech);
    append('act',v.after);
  }
  const join=kind=>parts.filter(o=>o.kind===kind).map(o=>o.text).join(' ');
  return {parts,say:join('say'),act:join('act')};
}
