export const native=k=>k==='kobold'||k==='horde';
export const efforts=[['default','Auto'],['none','None'],['minimal','Min'],['low','Low'],['medium','Medium'],['high','High'],['max','Max']];
const order=['none','minimal','low','medium','high','xhigh','max'];
const standard=['low','medium','high'];
const extended=[...standard,'xhigh'];
const automatic=['openrouter','nano'];
const openReasoner=id=>/^(?:o[134](?:-|$)|gpt-(?:[5-9]|\d\d)(?:[.-]|$))/.test(id);
function reasoningLevels(k,id,supports){
  if(automatic.includes(k))return supports('reasoning')||supports('reasoning_effort')?order:[];
  if(k==='openai'&&openReasoner(id)){
    if(id.includes('chat-latest')||id==='o1-mini'||id==='o1-preview')return [];
    if(/-pro(?:-|$)/.test(id))return /^gpt-5\.[2-9]/.test(id)?['medium','high','xhigh']:['high'];
    if(/^gpt-5(\.|-|$)/.test(id)){
      if(/^gpt-5\.1(?:-|$)/.test(id))return ['none',...standard];
      if(/^gpt-5\./.test(id))return ['none',...extended];
      return ['minimal',...standard];
    }
    return id.startsWith('o')?standard:extended;
  }
  if(k==='deepseek')return ['none','low','high','max'];
  if(k==='gemini'){
    if(/gemini-2\.5/.test(id))return id.includes('pro')?['minimal',...standard]:['none','minimal',...standard];
    if(/gemini-3/.test(id))return id.includes('pro')?(/3\.0-|3-pro/.test(id)?['low','high']:standard):['minimal',...standard];
    if(/gemini-(4|neon|helium|hydrogen)/.test(id))return id.includes('helium')?['minimal',...extended]:/neon|hydrogen/.test(id)?extended:standard;
  }
  if(k==='groq'){
    if(id.includes('gpt-oss'))return standard;
    if(id.includes('qwen3.8'))return ['none',...standard];
    if(id.includes('muse-spark'))return extended;
  }
  return [];
}
const num=(x,min=1)=>Number.isSafeInteger(x)&&x>=min?x:Infinity;
export function profile(c){
  const k=c.provider,id=(c.model||'').trim().toLowerCase().replace(/^models\//,'');
  const meta=c.capabilities||{},known=meta.params;
  const supports=key=>!known||known.includes(key);
  const levels=reasoningLevels(k,id,supports);
  const selected=c.effort==='min'?'minimal':c.effort;
  let effort;
  if(levels.length&&order.includes(selected)){
    // Min and None use the lowest supported option on always-thinking models.
    effort=levels.find(x=>order.indexOf(x)>=order.indexOf(selected))||levels.at(-1);
  }
  const reasoning={};
  if(effort){
    if(automatic.includes(k))reasoning.reasoning={effort,exclude:true};
    else if(k==='deepseek'){
      reasoning.thinking={type:effort==='none'?'disabled':'enabled'};
      if(effort!=='none')reasoning.reasoning_effort=effort;
    }else reasoning.reasoning_effort=effort;
  }
  const open=k==='openai'&&openReasoner(id);
  const think=effort?effort!=='none':open||k==='deepseek'||k==='gemini'&&levels.length||
    /reasoner|thinking|gpt-oss|(^|\/)o[134](-|$)|(^|\/)gpt-5|gemini-[34]/.test(id)||known?.includes('reasoning');
  let size=think?({minimal:1536,low:2048,medium:3200,high:5200,xhigh:8192,max:8192}[effort]||3200):1024;
  // Gemini 2.5's compatibility API converts an explicit effort to a fixed
  // thinking budget. Leave room for the visible JSON as well.
  if(k==='gemini'&&id.includes('gemini-2.5')&&effort&&effort!=='none'){
    size=({minimal:1024,low:1024,medium:8192,high:24576})[effort]+1024;
  }
  const contextCap=num(meta.context,256),outputCap=num(meta.output);
  const context=Math.min(contextCap,native(k)?8192:Math.max(size*2,size>3200?16384:12288));
  const maxTokens=Math.min(outputCap,Math.floor(context/2),k==='horde'?440:k==='kobold'?560:size);
  const values={context,maxTokens,temperature:k==='gemini'||k==='deepseek'?1:.8,top_p:1,top_k:0,min_p:0,
    rep_pen:1,typical:1,rep_pen_range:0,frequency_penalty:0,presence_penalty:0,seed:-1};
  const keys={};
  function allow(id,name=id){if(supports(name))keys[id]=name}
  if(!open&&!(k==='deepseek'&&think)){
    allow('temperature');allow('top_p');
    if(k!=='deepseek')allow('seed',k==='mistral'?'random_seed':'seed');
    if(['openrouter','nano','openai','custom','completion','mistral','deepseek','together'].includes(k)){
      allow('frequency_penalty');allow('presence_penalty');
    }
    if(native(k)||['openrouter','nano','custom','completion','together'].includes(k)){
      allow('top_k');allow('rep_pen',native(k)?'rep_pen':'repetition_penalty');
      if(k!=='together')allow('min_p');
    }
    if(native(k)){allow('typical');allow('rep_pen_range')}
  }
  if(!open)allow('stops',native(k)?'stop_sequence':'stop');
  const outputKey=['openai','groq'].includes(k)||(!supports('max_tokens')&&known?.includes('max_completion_tokens'))?'max_completion_tokens':'max_tokens';
  return {values,keys,outputKey,contextCap,outputCap,reasoning,effort,levels,known:!!known};
}
export function samplingOptions(settings,opts){
  const {keys,values}=settings;
  const params={};
  for(const [id,name] of Object.entries(keys)){
    if(id==='stops'){
      const stops=opts.stops?.split(/\r?\n/).filter(v=>v.trim()).slice(0,4);
      if(stops?.length)params[name]=stops;
      continue;
    }
    const value=opts[id]??values[id];
    // Use just temperature for the normal preset. Leave neutral extras off the wire.
    if(id!=='temperature'&&value===values[id])continue;
    if((id==='rep_pen'||id==='top_p'||id==='typical')&&value<=0)continue;
    params[name]=value;
  }
  return params;
}
