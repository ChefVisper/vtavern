import {request,configured,errorMessage} from './providers.js';

// A draft is only a form suggestion. Never merge the raw response into the save.
export function drafts(root,config,a,specs){
  for(const button of root.querySelectorAll('[data-draft]')){
    const kind=button.dataset.draft,fields=specs[kind],status=button.nextElementSibling;
    button.onclick=async()=>{
      if(!configured(config)){status.textContent='Choose a model in Settings first.';return}
      const dialog=root.closest('dialog'),abort=new AbortController(),stop=()=>abort.abort();
      dialog?.addEventListener('close',stop,{once:true});
      status.textContent='Drafting…';button.disabled=true;
      const find=k=>root.querySelector('[data-key="'+k+'"]');
      try{
        const data={kind,idea:find('idea_'+kind)?.value,name:a.name,
          character:a.include?a.personality?.slice(0,600):undefined,
          current:Object.fromEntries(Object.keys(fields).map(k=>[k,find(k).value]))};
        const v=await request(config,'Draft one fictional '+kind+' for this character. Follow the idea if provided. Return only a JSON object with these fields: '+JSON.stringify(fields)+'. Scores are integers from 0 to 100.',data,abort.signal);
        if(!root.isConnected||abort.signal.aborted)return;
        let count=0;
        for(const key of Object.keys(fields)){
          const el=find(key),value=v?.[key];
          if(el.type==='number'){
            if(!Number.isFinite(value))continue;
            el.value=Math.max(+el.min,Math.min(+el.max,Math.round(value)));
          }else if(typeof value==='string'&&value.trim()){
            if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===value))continue;
            el.value=value.trim().slice(0,el.maxLength>0?el.maxLength:240);
          }else continue;
          count++;
        }
        status.textContent=count?'Review the draft, then Save.':'No matching fields returned.';
      }catch(e){status.textContent=errorMessage(e)}
      finally{button.disabled=false;dialog?.removeEventListener('close',stop)}
    };
  }
}
