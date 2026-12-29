// Distance uses the same grid metric as world.distance. Catalog entries are
// copied into active plans so later edits don't change an ongoing activity.
export const bands={close:[0,3],medium:[4,6],far:[7,10]};
export const durations={instant:'Instant',continuous:'Continuous'};
export const rangeLabels={close:'Close · 0–3',medium:'Medium · 4–6',far:'Far · 7–10'};
const fold=value=>String(value).toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const actionName=value=>typeof value==='string'?value.replace(/[<>{}*"\x00-\x1f]/g,' ').trim().split(/\s+/).slice(0,8).join(' ').slice(0,44).trim():'';
export function initialActions(){
  const actions={brushTeeth:{name:'Brushing Teeth',self:true,duration:'continuous',range:'close',desc:'Brush your teeth and rinse.',aliases:'brush teeth, brush my teeth, dişlerimi fırçala',color:'#86dac6'}};
  for(const [id,name,duration,range,desc,aliases,color] of [
    ['handshake','Handshake','instant','close','Shake hands once in greeting or agreement.','shake hands, shake her hand, shake his hand, el sıkış, tokalaş','#8dccba'],
    ['thumb','Thumb Wrestling','continuous','close','Lock thumbs and try to pin the other thumb.','thumb wrestle, thumb war, parmak güreşi','#eac37d'],
    ['arms','Arm Wrestling','continuous','close','Compete to press the other player’s hand down.','arm wrestle, bilek güreşi','#df9483'],
    ['dance','Dancing','continuous','close','Dance together and respond to each other’s steps.','dance with, dans et, dans ediyorum','#d4a0cd'],
    ['toss','Playing Catch','continuous','medium','Take turns tossing and catching a ball.','play catch, top atma','#9cb9f4'],
    ['signal','Hand Signal','instant','medium','Give a visible hand signal across the room.','give a signal, el işareti','#b5bd86'],
    ['wave','Distant Wave','instant','far','Wave to someone in the distance.','wave at, wave to, el salla','#98c7dd'],
    ['mime','Charades','continuous','far','Act out a clue from afar while the other person guesses.','play charades, sessiz sinema','#bcacf5']
  ])actions[id]={name,duration,range,desc,aliases,color};
  return actions;
}
export function cleanAction(o){
  const name=actionName(o?.name);
  const desc=typeof o?.desc==='string'?o.desc.trim().slice(0,500):'';
  if(!name||!fold(name)||!desc)throw Error('An action needs a name and description.');
  if(!Object.hasOwn(durations,o.duration)||!Object.hasOwn(bands,o.range)||
    typeof o.duration!=='string'||typeof o.range!=='string')throw Error('Choose a valid duration and range.');
  const aliases=typeof o.aliases==='string'?o.aliases.trim().slice(0,240):'';
  return {name,desc,aliases,...(o.self===true?{self:true}:{}),duration:o.duration,range:o.range,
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
    range:extra.range??'close',color:extra.color,aliases:extra.aliases});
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
