// Distance uses the same grid metric as world.distance. Catalog entries are
// copied into active plans so later edits don't change an ongoing activity.
// Older stories, shared entries, history snapshots and AI drafts use these keys.
const legacy={
  close:{minDistance:0,maxDistance:3},
  medium:{minDistance:4,maxDistance:6},
  far:{minDistance:7,maxDistance:10}
};
export function distances(def){
  if(def?.minDistance!==undefined||def?.maxDistance!==undefined)return def;
  const key=typeof def==='string'?def:def?.range;
  return Object.hasOwn(legacy,key)?legacy[key]:legacy.close;
}
export function migrateDistances(def){
  if(!def||!Object.hasOwn(def,'range'))return;
  if(!def.self)Object.assign(def,distances(def));
  delete def.range;
}
export function distanceLabel(def){
  if(def.self)return 'Self';
  const {minDistance:lo,maxDistance:hi}=distances(def);
  return lo===hi?lo+(lo===1?' tile':' tiles'):lo+'–'+hi+' tiles';
}
export const durations={instant:'Instant',continuous:'Continuous'};
const fold=value=>String(value).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const actionName=value=>typeof value==='string'?value.replace(/[<>{}*"\x00-\x1f]/g,' ').trim().split(/\s+/).slice(0,8).join(' ').slice(0,44).trim():'';
export function initialActions(){
  const actions={brushTeeth:{name:'Brushing Teeth',self:true,duration:'continuous',desc:'Brush your teeth and rinse.',aliases:'brush teeth, brush my teeth, dişlerimi fırçala',color:'#86dac6'}};
  for(const [id,name,duration,minDistance,maxDistance,desc,aliases,color] of [
    ['handshake','Handshake','instant',0,3,'Shake hands once in greeting or agreement.','shake hands, shake her hand, shake his hand, el sıkış, tokalaş','#8dccba'],
    ['thumb','Thumb Wrestling','continuous',0,3,'Lock thumbs and try to pin the other thumb.','thumb wrestle, thumb war, parmak güreşi','#eac37d'],
    ['arms','Arm Wrestling','continuous',0,3,'Compete to press the other player’s hand down.','arm wrestle, bilek güreşi','#df9483'],
    ['dance','Dancing','continuous',0,3,'Dance together and respond to each other’s steps.','dance with, dans et, dans ediyorum','#d4a0cd'],
    ['toss','Playing Catch','continuous',4,6,'Take turns tossing and catching a ball.','play catch, top atma','#9cb9f4'],
    ['signal','Hand Signal','instant',4,6,'Give a visible hand signal across the room.','give a signal, el işareti','#b5bd86'],
    ['wave','Distant Wave','instant',7,10,'Wave to someone in the distance.','wave at, wave to, el salla','#98c7dd'],
    ['mime','Charades','continuous',7,10,'Act out a clue from afar while the other person guesses.','play charades, sessiz sinema','#bcacf5']
  ])actions[id]={name,duration,minDistance,maxDistance,desc,aliases,color};
  return actions;
}
export function cleanAction(o){
  const name=actionName(o?.name);
  const desc=typeof o?.desc==='string'?o.desc.trim().slice(0,500):'';
  if(!name||!fold(name)||!desc)throw Error('An action needs a name and description.');
  if(typeof o.duration!=='string'||!Object.hasOwn(durations,o.duration))throw Error('Choose a valid duration.');
  const solo=o.self===true;
  const {minDistance,maxDistance}=distances(o);
  if(!solo){
    if(o.range!==undefined&&(typeof o.range!=='string'||!Object.hasOwn(legacy,o.range)))throw Error('Invalid distance.');
    if(!Number.isSafeInteger(minDistance)||minDistance<0||!Number.isSafeInteger(maxDistance)||maxDistance<1)
      throw Error('Enter whole tile counts. Min must be at least 0 and Max at least 1.');
    if(minDistance>maxDistance)throw Error('Min distance cannot exceed Max distance.');
  }
  const aliases=typeof o.aliases==='string'?o.aliases.trim().slice(0,240):'';
  return {name,desc,aliases,...(solo?{self:true}:{minDistance,maxDistance}),duration:o.duration,
    color:typeof o.color==='string'&&/^#[0-9a-f]{6}$/i.test(o.color)?o.color:'#eac37d'};
}
export function namedAction(s,name){
  return Object.values(s.catalog.actions).find(o=>fold(o.name)===fold(name));
}
export function matchAction(s,text){
  const line=' '+fold(text)+' ';
  let found,length=0;
  for(const o of Object.values(s.catalog.actions)){
    for(const word of [o.name,...(o.aliases||'').split(',')]){
      const phrase=fold(word);
      if(phrase.length>length&&line.includes(' '+phrase+' ')){found=o;length=phrase.length}
    }
  }
  return found;
}
export function temporaryAction(name,extra={}){
  return cleanAction({name,desc:extra.desc||'Take part in '+name+' together.',duration:extra.duration??'continuous',
    range:extra.range,minDistance:extra.minDistance,maxDistance:extra.maxDistance,color:extra.color,aliases:extra.aliases});
}
export function rememberAction(s,definition){
  const known=namedAction(s,definition.name);
  if(known)return known;
  const list=s.discoveries??=[];
  const draft=list.find(o=>fold(o.name)===fold(definition.name));
  if(draft)return draft;
  const item=cleanAction(definition);
  list.unshift(item);
  return item;
}
export function saveAction(s,id,definition,source){
  const item=cleanAction(definition);
  const other=namedAction(s,item.name);
  if(other&&other!==s.catalog.actions[id])throw Error('That action name is already in use.');
  s.catalog.actions[id||crypto.randomUUID()]=item;
  s.discoveries=(s.discoveries||[]).filter(o=>o!==source&&fold(o.name)!==fold(item.name));
}
