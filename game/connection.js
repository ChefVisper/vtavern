// Connection data stays on this browser origin, outside saves, prompts and
// undo frames. Binding the sealed value to its endpoint prevents key reuse
// if the saved URL changes. This is not a lock against same-origin scripts.
const legacy='vtavern:connection:1';
function access(mode,operation){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('vtavern-device',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('connection');
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const db=open.result,tx=db.transaction('connection',mode);
      const request=operation(tx.objectStore('connection'));
      tx.oncomplete=()=>{db.close();resolve(request.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
const encode=s=>new TextEncoder().encode(s);
const seal=(c,iv)=>({name:'AES-GCM',iv,additionalData:encode(c.provider+'\n'+c.url)});
export async function saveConnection({provider,url,model,effort,capabilities,key}){
  const data={provider,url,model,effort,capabilities};
  if(key){
    data.handle=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    data.iv=crypto.getRandomValues(new Uint8Array(12));
    data.secret=await crypto.subtle.encrypt(seal(data,data.iv),data.handle,encode(key));
  }
  await access('readwrite',store=>store.put(data,'active'));
  sessionStorage.removeItem(legacy);
}
export async function readConnection(){
  const saved=await access('readonly',store=>store.get('active'));
  if(!saved){
    const previous=JSON.parse(sessionStorage.getItem(legacy));
    if(!previous?.provider)return;
    await saveConnection(previous);
    return previous;
  }
  const {secret,iv,handle,...connection}=saved;
  const key=secret?new TextDecoder().decode(await crypto.subtle.decrypt(seal(connection,iv),handle,secret)):'';
  return {...connection,key};
}
export async function forgetConnection(){
  await access('readwrite',store=>store.delete('active'));
  sessionStorage.removeItem(legacy);
}
