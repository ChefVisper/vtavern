import {sees} from './vision.js';
import {chance} from './hearing.js';
import {invitation} from './rooms.js';
import {partner,interruption} from './interactions.js';
import {routine} from './life.js';

export function deliveredRequest(s,a,c){
  const line=s.pending[a.id];
  if(!line||!c||c.on.vision&&c.on.hearing)return line;
  const speech=c.on.hearing?line.speech:'',actions=c.on.vision?line.actions:'';
  const msg=speech||actions;
  if(!msg)return null;
  const events=line.events?.filter(e=>e.kind==='say'?c.on.hearing:c.on.vision);
  return {...line,speech,actions,events,directive:interruption(msg),room:invitation(s,msg)?.name};
}
// A manual wait can advance one scene participant without waking the whole
// cast. Selection is a scheduling preference, never a fictional message.
export function schedule(s,eligible,p,t,c,waitTarget=null){
  const ranked=[];
  const waiting=waitTarget!==null&&c.flags.aiOnWait&&c.background>0;
  for(let i=0;i<eligible.length;i++){
    const a=eligible[(i+t-1)%eligible.length],line=deliveredRequest(s,a,c);
    const last=c.on.hearing&&a.memory.findLast(e=>e.turn>=s.turn-1&&e.id>(a.life?.noticed??0)&&e.from!==a.id&&
      (e.kind==='say'&&e.to===a.id||e.kind==='sound'));
    const other=partner(s,a);
    const direct=!!line&&(line.directed!==false||line.directive)||other===p;
    const active=!!line||a.lastActivity?.turn===s.turn;
    const background=!direct&&!active;
    if(c.mode==='economy'&&!line&&other!==p)continue;
    const busy=a.plan||a.life?.job&&c.flags.staged||c.on.intentions&&a.life?.intent?.paused;
    const due=!a.life?.decided||s.turn-a.life.decided>=c.interval||routine(s,a,c)?.task!==a.life?.lastRoutine;
    let priority=direct?5:active?4:last?3:other?2:1;
    if(background&&c.mode!=='full'){
      if(c.mode==='economy'||!last&&(busy||!due||!c.flags.initiative))continue;
    }
    if(line?.directed)priority++;
    ranked.push({a,priority,background});
  }
  // Preserve normal rotation and pending conversations. Only fill a gap
  // when nobody is due, unless the player chose a specific participant.
  if(waiting&&!ranked.some(item=>!item.background)){
    let focus=eligible.find(a=>a.id===waitTarget);
    if(!focus&&!ranked.length&&c.flags.initiative){
      let score=-1;
      for(let i=0;i<eligible.length;i++){
        const a=eligible[(i+t-1)%eligible.length];
        // No hearing roll and no new evidence for the actor.
        const visible=sees(s,p,a),audible=!visible&&chance(s,p,a)>0;
        const recent=a.memory.some(e=>e.turn>=s.turn-1&&e.from===p.id&&e.to===a.id&&
          (e.kind==='say'?c.on.hearing:c.on.vision));
        const weight=(visible?3:audible?2:0)+(recent?2:0);
        if(weight>score){focus=a;score=weight}
      }
    }
    if(focus){
      const existing=ranked.find(item=>item.a===focus);
      if(existing)existing.priority=4;
      else ranked.push({a:focus,priority:4,background:true});
    }
  }
  ranked.sort((a,b)=>b.priority-a.priority);
  let left=c.background;
  const chosen=new Set();
  for(const item of ranked){
    if(chosen.size>=c.calls)break;
    if(item.background){
      if(!left)continue;
      left--;
    }
    chosen.add(item.a);
  }
  return chosen;
}

// One snapshot per batch. Apply in deterministic order and check the live
// position, ownership and visibility again when resolving each command.
export function batches(s,scheduled,check,model,c){
  const ahead=new Map(),queue=[...scheduled];
  let cursor=0;
  return async a=>{
    if(!ahead.has(a)){
      const group=queue.slice(cursor,cursor+c.parallel);
      cursor+=group.length;
      const results=await Promise.all(group.map(async actor=>{
        try{return await model(s,actor,!!deliveredRequest(s,actor,c),check)}
        catch(err){if(err.name==='TurnBudget')return {deferred:true};throw err}
      }));
      group.forEach((b,i)=>ahead.set(b,results[i]));
    }
    const d=ahead.get(a);ahead.delete(a);
    return d;
  };
}
export function allocation(c,defer){
  let left=c.round;
  return ({tokens,output})=>{
    if(!c.round)return;
    if(tokens+output>left){
      defer?.();
      throw Object.assign(Error('Turn token budget reached'),{name:'TurnBudget'});
    }
    left-=tokens+output;
  };
}
