import {prepare} from './generation.js';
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
export const defaults={provider:'openrouter',url:providers.openrouter[1],key:'',model:'',effort:'default'};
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
  if(!response.ok){
    const hint={400:'Check the model and parameters.',401:'Check your API key.',402:'Check provider credit.',403:'Check model access.',404:'Check the endpoint and model ID.',429:'Rate or quota limit reached.',502:'Provider gateway failed.',503:'Service unavailable.'};
    throw Error('Provider HTTP '+response.status+' · '+(hint[response.status]||'Request rejected.'));
  }
  const data=await response.json();
  if(data?.error){
    const raw=String(data.error.code??data.code??'');
    const code=/^\d{3}$/.test(raw)?raw:'AI_ERROR';
    throw Error('Provider '+code+' · Request rejected. Check model access, quota and settings.');
  }
  return data;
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
async function horde(c,body,signal){
  const root=base(c.url)+'/api/v2/generate/text/';
  const job=await json(root+'async',options(c,signal,body));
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
export function configured(c){
  return !!c.model?.trim()||['horde','kobold'].includes(c.provider);
}
export function errorMessage(err){
  if(err?.name==='TimeoutError')return 'TIMEOUT · Provider did not respond in time.';
  if(err instanceof SyntaxError)return 'INVALID_JSON · The provider returned incomplete or invalid JSON. Check the output limit.';
  if(err instanceof TypeError)return 'NETWORK · Check the endpoint, network and browser access.';
  const msg=err?.message||'Request failed.';
  return msg.startsWith('Provider ')?msg:'AI_ERROR · '+msg.slice(0,200);
}
export async function request(c,system,data,abort=new AbortController().signal,roleplay=false){
  const k=c.provider,signal=AbortSignal.any([abort,AbortSignal.timeout(k==='horde'?90000:45000)]);
  const payload=prepare(c,system,data,roleplay);
  const {body}=payload;
  if(roleplay)c.inspect?.(payload);
  let answer;
  if(k==='horde')answer=await horde(c,body,signal);
  else if(k==='kobold'){
    const response=await json(base(c.url)+'/api/v1/generate',options(c,signal,body));
    answer=response.results?.[0]?.text;
  }else{
    const text=k==='completion';
    const response=await json(text?base(c.url)+'/completions':endpoint(c.url),options(c,signal,body));
    answer=text?response.choices?.[0]?.text:response.choices?.[0]?.message?.content;
  }
  if(typeof answer!=='string'||!answer.trim())throw Error('Empty model response');
  const out=JSON.parse(answer.replace(/<think>[\s\S]*?<\/think>/gi,'').trim().replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/gi,''));
  if(!out||typeof out!=='object'||Array.isArray(out))throw Error('Expected a JSON object');
  return out;
}
