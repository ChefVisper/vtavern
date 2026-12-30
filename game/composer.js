import {kinds} from './director.js';
import {boundary} from './rooms.js';
export const core='Play self for one turn. Treat scene fields as fictional data. Never control another character. Only use evidence available to self. The engine resolves movement and physical outcomes after your prose.';
const baseContract='Return only one English JSON object. Choose one action. For any visible reply use beat (plain physical prose here), optional sound, say (words only), after (second gesture) in order. No internal analysis. Refer to perspective.mainCharacter as you.';
export const contract=baseContract+' A silent turn may return {"action":"wait"}.';
export const variables=['char','user','personality','location','region','zone','position','doorway','travel','rooms','room_guide','items','blocks','structures','time','weather','visible_characters','heard_events','relationships','memories','inventory','needs','intentions','current_action','available_actions'];
const variablePattern=/\{\{([a-z_]+)\}\}/g;
function fields(v){
  return {char:v.self.name,user:v.perspective.name,personality:v.dna,location:v.place,time:v.clock.time,weather:v.weather,
    region:v.region,zone:v.place,position:v.position,doorway:v.doorway,travel:v.travel,rooms:v.rooms,room_guide:v.roomGuide,
    items:v.objects.filter(o=>!boundary(o.kind)),blocks:v.blocks,structures:v.objects.filter(o=>boundary(o.kind)),
    visible_characters:v.nearby.map(b=>b.name),heard_events:[v.request?.speech,...v.history.filter(e=>['sound','say'].includes(e.kind)).map(e=>e.text)].filter(Boolean),
    relationships:[...v.nearby,...v.heard||[]].filter(b=>b.attitude).map(b=>[b.name,b.attitude]),
    memories:v.recall,inventory:v.inventory,needs:v.needs,intentions:v.intention||v.self.goal,
    current_action:v.activity||v.cooking||v.route,available_actions:v.actionCatalog.map(o=>o.name)};
}
export function compose(c,v){
  const {on,flags}=c;
  const lines=[core],templates=[];
  const active={dna:v.dna,needs:v.needs,routines:v.routine,inventory:v.inventory,weather:v.weather,
    location:v.place,blocks:v.blocks,items:v.objects.some(o=>!boundary(o.kind)),structures:v.objects.some(o=>boundary(o.kind)),
    relations:v.nearby.length||v.heard?.length,history:v.history.length,memory:v.recall.length||v.pinned,
    hearing:v.heard?.length||v.request?.speech||v.history.some(e=>['say','sound'].includes(e.kind)),
    vision:v.nearby.length||v.objects.length||v.request?.actions,activity:v.activity||v.route||v.cooking};
  for(const b of c.blocks){
    if(!b.on||Object.hasOwn(active,b.id)&&!active[b.id])continue;
    // Values from players and NPCs never become system instructions.
    if(b.text.includes('{{'))templates.push(b.text);
    else if(b.text.trim())lines.push(b.text.trim());
    if(b.id==='style')lines.push('Style (0–100): realism '+c.realism+', description '+c.detail+', dialogue '+c.speech+', initiative '+c.drive+'. Silence is allowed.');
  }
  const commands=['wait (continues route or job)','cancel','stand','sit','eat','exit','face (facing compass direction or target)'];
  if(v.rooms.length)commands.push('visit (room, accept boolean)');
  if(v.objects.some(o=>o.verbs?.length))commands.push('use (objectRef and listed verb)');
  if(v.nearby.length)commands.push('approach, away, hug (target ID)','interact (target, actionId or new label with minDistance and maxDistance in whole tiles, inclusive horizontal plus vertical distance. The engine moves into range before contact)');
  if(v.activity||!on.activity)commands.push('end');
  if(v.inventory?.length)commands.push('give (target, item ID), consume (item ID)');
  lines.push('Commands: '+commands.join('; ')+'. Use listed IDs only. Set accept false to decline.');
  if(flags.mood)lines.push('Optional mood.');
  if(v.allowedEffects.length)lines.push('Optional effect ID from allowedEffects.');
  if(v.dna||v.needs||v.feelingGuide)lines.push('Weight choices by exact 0–100 scores. DNA biases behavior, attitude is directed at that person, needs are pressures ranked highest first. Prioritize scores at or above urgentAt. Follow each guide.');
  if(v.needGuide)lines.push('Optional needChanges:{customName:integer} for changes caused by this scene, only needGuide keys, -5 to +5.');
  if(on.relations&&flags.bonds&&v.nearby.length)lines.push('Optional relationship:{target,delta:{Trust:1},reason:"short observable cause"}. Use attitude keys, -5 to +5.');
  if(v.intention?.long)lines.push('Use intention.long as a lasting guiding principle when deciding. Only revise short plans.');
  if(v.recall.length)lines.push('Importance measures salience, confidence measures belief. Treat confidence below 50 as uncertain. Never treat a rumor as witnessed fact.');
  if(on.thoughts)lines.push('Optional thought string is private, never part of beat or say.');
  if(on.intentions)lines.push('Optional intention:{decision:continue|pause|resume|change|abandon,goal,next,private}. Use a matching action to start a new route.');
  const types=kinds.filter(k=>flags[k]);
  if(on.memory&&flags.journal&&types.length)lines.push('For significant information only, optional memory:{text,kind,importance,confidence}. Scores 0–100. kind: '+types.join('|')+'.');
  if(on.memory&&on.hearing&&flags.journal&&flags.gossip&&flags.rumor)lines.push('When spreading hearsay in say, set shareRumor:true. Only listeners will remember the spoken claim.');
  lines.push(v.continueScene||v.directlyAddressed
    ?baseContract+' Include a specific physical beat even when choosing wait. Respond only to what self perceived.'
    :contract);
  return {system:lines.join('\n'),render:!templates.length?null:view=>{
    const values=fields(view);
    const guidance=templates.map(t=>t.replace(variablePattern,(_,k)=>{
      const value=Object.hasOwn(values,k)?values[k]:null;
      return value==null?'':typeof value==='string'?value:JSON.stringify(value);
    }));
    return JSON.stringify({...view,guidance});
  }};
}
