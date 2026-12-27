// One visibility policy for the Outfit screen and every NPC observation.
// Each layer covers only the slots underneath it.
export function visibleSlot(a,slot){
  const g=a.gear;
  if(slot==='body')return !g.coat;
  if(slot==='vest')return !g.body&&!g.coat;
  if(slot==='lining')return !g.legs;
  if(slot==='underwear')return !g.legs&&!g.lining;
  return true;
}
export function outfit(s,a,self=false){
  const details={};
  for(const [slot,id] of Object.entries(a.gear)){
    const piece=s.catalog.clothes[id];
    if(!piece||!self&&!visibleSlot(a,slot))continue;
    details[slot]={name:piece.name,detail:piece.desc.trim().slice(0,140)};
  }
  return details;
}

// Cues describe this observer's inclinations. The reverse bond stays private.
export function socialCues([friendship,trust,respect,attraction,fear,resentment,familiarity]){
  const cues=[];
  if(fear>=65)cues.push('wary of proximity, watch for an exit');
  if(resentment>=65)cues.push('a grievance may color even a favor');
  if(friendship>=70)cues.push('warm, inclined to help');
  else if(friendship<=10)cues.push('little goodwill');
  if(trust>=70)cues.push('can confide or take their word');
  else if(trust<=30)cues.push('check claims before confiding');
  if(respect>=70)cues.push('take their judgment seriously');
  else if(respect<=15)cues.push('question their judgment');
  if(attraction>=70)cues.push('drawn to them, no assumption of reciprocity');
  if(familiarity>=70)cues.push('familiar ease, use real shared memories');
  else if(familiarity<25)cues.push('little shared history');
  return cues.join(' / ')||undefined;
}
