import {migrateDistances} from './actions.js';
import {traitKinds} from './traits.js';
// Share definitions only. Actor assignments, timers, drafts and ongoing
// interactions belong to their story. A local definition can be shadowed
// by the same ID (e.g. a starter perk) until sharing is turned off.
const storageKey='vtavern:global:1';
const kinds=['perks','effects','actions','clothes',...traitKinds];
const normalize=s=>s.trim().toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('ı','i');
const plain=({global,local,...data})=>data;
function inUse(s,kind,id){
  if(traitKinds.includes(kind))return Object.values(s.people).some(a=>a.life?.[kind]?.[id]!=null||
    kind==='feelings'&&Object.values(a.life?.feelings||{}).some(v=>v[id]!=null));
  if(kind==='clothes')return Object.values(s.people).some(a=>Object.values(a.gear).includes(id));
  return kind!=='actions'&&Object.values(s.people).some(a=>a[kind].some(o=>o.id===id));
}
function duplicate(defs,id,name){
  return Object.entries(defs).some(([k,d])=>k!==id&&normalize(d.name)===normalize(name));
}
export class SharedCatalog{
  constructor(storage){this.storage=storage}
  read(){
    const data=JSON.parse(this.storage.getItem(storageKey)||'{}');
    for(const def of Object.values(data.actions||{}))migrateDistances(def);
    return Object.fromEntries(kinds.map(kind=>[kind,data[kind]||{}]));
  }
  apply(s){
    let shared;
    try{shared=this.read()}catch{return s}
    for(const kind of kinds){
      const defs=s.catalog[kind]??={},globals=shared[kind];
      // Clean up a withdrawn import, preserving any character references.
      for(const [id,o] of Object.entries(defs)){
        if(!o.global)continue;
        if(o.local)defs[id]=o.local;
        else if(!globals[id]&&inUse(s,kind,id))defs[id]=plain(o);
        else delete defs[id];
      }
      const names=new Map(Object.entries(defs).map(([id,o])=>[normalize(o.name),id]));
      for(const [id,o] of Object.entries(globals)){
        if(kind==='clothes'&&defs[id]&&o.slot!==defs[id].slot&&inUse(s,kind,id))continue;
        const conflict=names.get(normalize(o.name));
        // Independent local entries with the same name take precedence.
        if(conflict&&conflict!==id&&!inUse(s,kind,id))continue;
        defs[id]={...o,global:true,local:defs[id]||null};
      }
    }
    return s;
  }
  // Keep only local data and a fallback for assigned imports on disk.
  // Large shared catalogs need not be duplicated for every save.
  localState(s){
    const catalog={...s.catalog};
    for(const kind of kinds){
      const local={};
      for(const [id,o] of Object.entries(catalog[kind]||{})){
        if(!o.global)local[id]=o;
        else if(o.local)local[id]=o.local;
        else if(inUse(s,kind,id))local[id]=o;
      }
      catalog[kind]=local;
    }
    return {...s,catalog};
  }
  set(s,kind,id,definition,enabled){
    if(!kinds.includes(kind))throw Error('This catalog stays local.');
    const defs=s.catalog[kind]??={},old=defs[id],data=plain(definition);
    if(kind==='clothes'&&old&&old.slot!==data.slot&&(enabled||old.global))throw Error('Create another entry to change the slot of a shared garment.');
    if(duplicate(defs,id,data.name))throw Error('That name is already in this catalog.');
    if(!enabled&&!old?.global){defs[id]=data;return}
    const shared=this.read();
    if(enabled){
      if(duplicate(shared[kind],id,data.name))throw Error('That name is already in the global catalog.');
      shared[kind][id]=data;
    }else delete shared[kind][id];
    // Write first so a storage failure leaves the open editor intact.
    this.storage.setItem(storageKey,JSON.stringify(shared));
    defs[id]=enabled?{...data,global:true,local:old?.global?old.local:data}:data;
  }
}
