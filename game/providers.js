// Adapted from the vChat provider adapters in this repository's original source.
export const providers={
  openrouter:['OpenRouter','https://openrouter.ai/api/v1'],
  nano:['NanoGPT','https://nano-gpt.com/api/v1'],
  openai:['OpenAI','https://api.openai.com/v1'],
  gemini:['Gemini','https://generativelanguage.googleapis.com/v1beta/openai'],
  groq:['Groq','https://api.groq.com/openai/v1'],
  mistral:['Mistral','https://api.mistral.ai/v1'],
  deepseek:['DeepSeek','https://api.deepseek.com/v1'],
  together:['Together AI','https://api.together.xyz/v1'],
  kobold:['KoboldCpp','http://127.0.0.1:5001'],
  horde:['AI Horde','https://aihorde.net'],
  completion:['OpenAI-compatible text','http://127.0.0.1:1234/v1'],
  custom:['Custom chat completions','http://127.0.0.1:1234/v1']
};
export const defaults={provider:'openrouter',url:providers.openrouter[1],enabled:false,key:'',model:'',effort:'default'};
export function base(url){
  const u=new URL(url);
  if(u.username||u.password||u.search||u.hash||!(u.protocol==='https:'||
   u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Use HTTPS or a local server.');
  return u.href.replace(/\/+$/,'');
}
export function endpoint(url){return base(url)+'/chat/completions'}
function options(c,signal,body){
  const headers={};
  if(c.provider==='horde'){
    headers.apikey=c.key||'0000000000';headers['Client-Agent']='vTavern:2.0:local';
  }else if(c.key)headers.Authorization='Bearer '+c.key;
  if(body)headers['Content-Type']='application/json';
  return {signal,headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,credentials:'omit',redirect:'error'};
}
async function json(url,init){
  const response=await fetch(url,init);
  if(!response.ok)throw Error('Provider HTTP '+response.status);
  return response.json();
}
export async function listModels(c,signal=AbortSignal.timeout(16000)){
  const k=c.provider;
  const path=k==='horde'?'/api/v2/status/models?type=text':k==='kobold'?'/api/v1/model':'/models';
  const data=await json(base(c.url)+path,options(c,signal));
  const rows=k==='kobold'?[data.result]:data.data||data.models||data;
  if(!Array.isArray(rows))throw Error('Invalid model list.');
  const ids=rows.map(x=>typeof x==='string'?x:x?.id||x?.name).filter(x=>typeof x==='string'&&x.trim());
  if(!ids.length)throw Error('No models found.');
  return [...new Set(ids)].sort((a,b)=>a.localeCompare(b));
}
async function horde(c,prompt,signal){
  const root=base(c.url)+'/api/v2/generate/text/';
  const job=await json(root+'async',options(c,signal,{prompt,models:c.model?[c.model]:[],params:{max_length:440,temperature:.7,n:1}}));
  if(!job.id)throw Error('No job ID');
  const url=root+'status/'+encodeURIComponent(job.id);
  try{
    while(true){
      signal.throwIfAborted();
      const status=await json(url,options(c,signal));
      if(status.faulted)throw Error('Generation failed');
      if(status.done)return status.generations?.[0]?.text;
      await new Promise(resolve=>setTimeout(resolve,1400));
    }
  }finally{
    if(signal.aborted)fetch(url,{...options(c,AbortSignal.timeout(3000)),method:'DELETE'}).catch(()=>{});
  }
}
export async function request(c,system,data,abort){
  const k=c.provider,signal=AbortSignal.any([abort,AbortSignal.timeout(k==='horde'?90000:45000)]);
  const input=JSON.stringify(data),prompt=system+'\nScene data\n'+input+'\nJSON response\n';
  let answer;
  if(k==='horde')answer=await horde(c,prompt,signal);
  else if(k==='kobold'){
    const response=await json(base(c.url)+'/api/v1/generate',options(c,signal,{prompt,max_length:560,temperature:.7}));
    answer=response.results?.[0]?.text;
  }else{
    const text=k==='completion',body={model:c.model,stream:false,max_tokens:620};
    if(text)body.prompt=prompt;
    else body.messages=[{role:'system',content:system},{role:'user',content:input}];
    if(['openrouter','nano'].includes(k)&&['low','medium','high'].includes(c.effort)){
      body.reasoning={effort:c.effort,exclude:true};
      body.max_tokens={low:1800,medium:3200,high:5200}[c.effort];
    }
    const response=await json(text?base(c.url)+'/completions':endpoint(c.url),options(c,signal,body));
    answer=text?response.choices?.[0]?.text:response.choices?.[0]?.message?.content;
  }
  if(typeof answer!=='string'||!answer.trim())throw Error('Empty model response');
  const out=JSON.parse(answer.replace(/<think>[\s\S]*?<\/think>/gi,'').trim().replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/gi,''));
  if(!out||typeof out!=='object'||Array.isArray(out))throw Error('Expected a JSON object');
  return out;
}
