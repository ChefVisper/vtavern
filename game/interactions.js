import {distance,record} from './world.js';
import {normalize} from './rooms.js';

// Sessions belong to a pair, independent of which character is controlled.
// Contact stays cardinal even though walking can be diagonal.
export const session=(s,a)=>s.activities?.find(pair=>pair.ids.includes(a.id));
export const partner=(s,a,pair=session(s,a))=>s.people[pair?.ids.find(id=>id!==a.id)];
const together=(a,b)=>a&&b&&a.node===b.node&&distance(a,b)===1;
const asleep=a=>a.effects.some(e=>e.id==='sleep');
export const actionName=value=>typeof value==='string'?value.replace(/[<>{}*"\x00-\x1f]/g,' ').trim().split(/\s+/).slice(0,6).join(' ').slice(0,44).trim():'';
const known=[
  [/parmak gures|thumb[- ]?(war|wrestl)/,'Thumb Wrestling'],
  [/bilek gures|arm[- ]?wrestl/,'Arm Wrestling'],
  [/elini tut|el ele tutus|hold(?:s|ing)? .*hand|join(?:s|ing)? hands/,'Holding Hands'],
  [/dans (ed|et)|\bdanc(e|ing|es)\b/,'Dancing'],
  [/satranc|\bchess\b/,'Playing Chess'],
  [/tas kagit makas|rock[ ,\-]+paper[ ,\-]+scissors/,'Rock Paper Scissors'],
  [/\b(spar|sparring)\b|antrenman yap/,'Sparring'],
  [/staring contest|bakisma yarismasi/,'Staring Contest'],
  [/playing cards|play cards|iskambil/,'Playing Cards']
];
export function activityCue(text){
  const t=normalize(text).replaceAll('’',"'");
  if(/\b(watch|watches|think about|talk about|remember|suggest|ask about|do not|not|maybe|izliyor|dusunuyor|hakkinda)\b/.test(t))return;
  if(/\b(stop|finish|end|quit|avoid|bitir|birak|vazgec|don't|never|won't)\b/.test(t))return;
  return known.find(([pattern])=>pattern.test(t))?.[1];
}
export function interruption(text){
  const t=normalize(text).replaceAll('’',"'");
  if(/\b(don't|do not|never) (come|turn|stop)|\bgeri gelme\b|\b(can't|cannot|can hardly) wait\b/.test(t))return;
  if(/\b(come (right )?back|come (back )?here|return to me|turn around|geri (gel|don)|yanima (geri )?gel|buraya (geri )?gel)\b/.test(t))return 'recall';
  if(/\b(stop( walking| there)?|hold on|wait( here| there)?|stay (put|here|there)|never mind|cancel that|don't go|do not go|dur|gitme|bekle|vazgec(tim)?|iptal|orada kal)\b/.test(t))return 'cancel';
}
export function endsActivity(text){
  return /\b(stop|end|quit|finish|let go|enough|that's enough|birak|bitir(elim)?|dur|yeter|vazgec(tim)?)\b/.test(normalize(text));
}
export function activityState(s,a){
  const pair=session(s,a);
  if(pair)return {status:'active',name:pair.name,with:partner(s,a,pair).id,turns:pair.turns};
  if(a.plan?.action==='interact')return {status:'approaching',name:a.plan.label,with:a.plan.target,turns:0};
  if(a.lastActivity?.turn>=s.turn-1)return a.lastActivity;
}
export function failedActivity(s,a,name,b,reason){
  a.lastActivity={status:'failed',name,with:b?.id,turns:0,reason,turn:s.turn};
  record(s,a,'could not start '+name+' — '+reason+'.','act',b?.id);
  return false;
}
export function startActivity(s,a,b,label){
  const name=actionName(label);
  if(!name)return false;
  if(!together(a,b))return failedActivity(s,a,name,b,'out of reach');
  if(asleep(a)||asleep(b))return failedActivity(s,a,name,b,'someone is asleep');
  const current=session(s,a);
  if(current&&partner(s,a)===b&&current.name===name)return true;
  if(current||session(s,b))return failedActivity(s,a,name,b,'already busy');
  const pair={ids:[a.id,b.id],name,turns:1,started:s.turn};
  (s.activities??=[]).push(pair);
  for(const actor of [a,b]){
    if(actor.task)actor.goal=actor.task.previousGoal||'';
    actor.plan=null;actor.task=null;
    delete actor.lastActivity;
  }
  record(s,a,(a.name==='You'?'start ':'starts ')+name+' with '+(b.name==='You'?'you':b.name)+'.','act',b.id);
  return true;
}
export function endActivity(s,a,reason='ended by participant'){
  const pair=session(s,a);
  if(!pair){
    if(a.plan?.action!=='interact')return false;
    const {label,target}=a.plan;
    a.plan=null;
    failedActivity(s,a,label,s.people[target],'cancelled before contact');return true;
  }
  const b=partner(s,a,pair);
  s.activities=s.activities.filter(x=>x!==pair);
  for(const actor of [a,b]){
    if(!actor)continue;
    actor.lastActivity={status:'ended',name:pair.name,with:actor===a?b?.id:a.id,turns:pair.turns,reason,turn:s.turn};
    actor.nextTask=s.rounds[actor.node]+2;
  }
  const line=(a.name==='You'?'end ':'ends ')+pair.name+' after '+pair.turns+' turn'+(pair.turns===1?'':'s')+' ('+reason+').';
  record(s,a,line,'act',b?.id);
  return true;
}
export function reconcile(s){
  for(const pair of s.activities||[]){
    const [a,b]=pair.ids.map(id=>s.people[id]);
    if(!together(a,b))endActivity(s,a||b,'moved apart');
    else if(asleep(a)||asleep(b))endActivity(s,a,'fell asleep');
  }
}
export function progress(s){
  reconcile(s);
  for(const pair of s.activities||[]){
    if(s.people[pair.ids[0]].node===s.node&&pair.started<s.turn)pair.turns++;
  }
}
export function localActivity(s,a){
  const pair=session(s,a);
  const beats=pair.name==='Thumb Wrestling'?
    ['hooks thumbs and waits for the count.','feints left, then tries to pin the other thumb.','slips free just before the count.','adjusts the grip and goes for another pin.']:
    ['settles into the rhythm of '+pair.name+'.','keeps going, watching for the next move.','continues '+pair.name+' with a small smile.'];
  return {action:'wait',act:beats[(pair.turns-1)%beats.length],target:partner(s,a).id};
}
