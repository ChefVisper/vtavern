import {axes,baseDNA,rates} from './director.js';
import {dimensions,relation} from './world.js';
import {live} from './perspective.js';

// Snapshot only the scores that exist. Baselines cover first-time changes
// without expanding a complete matrix of character pairs every turn.
export function capture(s,actors=Object.values(s.people)){
  const result=new Map();
  for(const a of actors){
    const life=a.life||{};
    result.set(a.id,{relations:{...a.relations},dna:{...life.dna},needs:{...life.needs},mood:a.mood,
      feelings:Object.fromEntries(Object.entries(life.feelings||{}).map(([k,v])=>[k,{...v}]))});
  }
  return result;
}
export function changes(s,before,source='Manual edit',causes=new Map(),group=''){
  const list=s.changes??=[];
  for(const [id,old] of before){
    const a=s.people[id];
    if(!a)continue;
    const life=a.life||{};
    function add(section,values,target='',reason=source){
      if(!values.length)return;
      const cause=causes.get(id);
      if(section==='Feelings'&&cause?.familiar===target&&values.length===1&&values[0][0]==='Familiarity')reason='Heard a direct reply';
      if(section==='Feelings'&&cause?.target===target&&cause.reason)reason=cause.reason;
      const row={turn:s.turn,id,section,target,values,reason};
      const last=list.at(-1);
      if(group&&last?.group===group&&last.turn===s.turn&&last.id===id&&last.target===target&&last.section===section){
        row.values[0][1]=last.values[0][1];list.pop();
        if(row.values[0][1]===row.values[0][2])return;
      }
      if(group)row.group=group;
      list.push(row);
    }
    const diff=(label,from,to)=>{
      const round=n=>Math.round(n*100)/100;
      from=round(from);to=round(to);
      return from===to?[]:[[label,from,to]];
    };
    const custom=(kind,prev={},next={})=>Object.entries(s.catalog[kind]||{}).flatMap(([key,d])=>
      diff(d.name,prev[key]??d.initial,next[key]??d.initial));
    const needs=Object.keys(rates).flatMap(k=>diff(k,old.needs[k]??20,life.needs?.[k]??20));
    add('Needs',needs.concat(custom('needs',old.needs,life.needs)),'',causes.get(id)?.needs||source);
    const dna=Object.keys(axes).flatMap(k=>diff(k,baseDNA({id,life:old},k),baseDNA(a,k)));
    add('DNA',dna.concat(custom('dna',old.dna,life.dna)));
    if(a.mood!==old.mood)add('Mood',[['Mood',old.mood,a.mood]]);
    for(const target of new Set([...Object.keys(a.relations),...Object.keys(life.feelings||{})])){
      const prior=relation(old,target),next=relation(a,target);
      const values=dimensions.flatMap((k,i)=>diff(k,prior[i],next[i]));
      add('Feelings',values.concat(custom('feelings',old.feelings[target],life.feelings?.[target])),target);
    }
  }
  if(list.length>120)list.splice(0,list.length-120);
}
export function visibleChanges(s){
  return (s.changes||[]).filter(row=>!live(s)||row.id===s.controlled).slice().reverse();
}
