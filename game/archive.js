import {SharedCatalog} from './shared.js';
import {newWorld,record} from './world.js';
import {upgrade} from './saves.js';

const legacy={inn:'vtavern:hearth:1',home:'vtavern:willow:1'};
const designs='vtavern:design:',games='vtavern:play:';
export const originals={inn:'Ember Inn',home:'Willow House'};
const key=id=>Object.hasOwn(legacy,id)?legacy[id]:games+id;
const read=raw=>upgrade(JSON.parse(raw));

// Separate keys per run avoid rewriting every world for each tile of a walk.
// Original saves keep their original keys. A new game never reuses a live key.
export class Archive {
  constructor(storage){this.storage=storage;this.shared=new SharedCatalog(storage);this.unreadable=new Set()}
  worlds(){
    const worlds=new Map(Object.entries(originals).map(([id,name])=>[id,{id,name,base:id}]));
    for(let i=0;i<this.storage.length;i++){
      const k=this.storage.key(i);
      if(!k?.startsWith(designs))continue;
      const id=k.slice(designs.length);
      try{
        const {title,world}=read(this.storage.getItem(k));
        worlds.set(id,{id,name:title||originals[id],base:world});
        this.unreadable.delete(k);
      }catch{
        this.unreadable.add(k);
        // Avoid overwriting an unreadable customized design with defaults.
        if(worlds.has(id))worlds.get(id).unavailable=true;
      }
    }
    return [...worlds.values()];
  }
  design(id){
    const raw=this.storage.getItem(designs+id);
    if(raw)return this.shared.apply(read(raw));
    if(!Object.hasOwn(originals,id))throw Error('World not found.');
    return this.shared.apply(newWorld(id));
  }
  saveDesign(id,state){
    if(state.turn!==1)throw Error('A world design must start on turn one.');
    // Visiting a region in Build is a camera choice. Only Control sets the starter.
    this.storage.setItem(designs+id,JSON.stringify({...this.shared.localState(state),node:state.people[state.controlled].node}));
  }
  create(title,base,opening=''){
    const name=title.trim().slice(0,48);
    if(!name||!['inn','home','blank'].includes(base))throw Error('Choose a name and layout.');
    if(this.worlds().some(w=>w.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a different world name.');
    const id=crypto.randomUUID(),state=newWorld(base);
    state.title=name;
    if(opening.trim()){
      state.customOpening=true;state.log=[];state.notes=opening.trim().slice(0,1600);
      for(const actor of Object.values(state.people))actor.memory=[];
      record(state,null,state.notes);
    }
    this.saveDesign(id,state);
    return id;
  }
  load(id,summary=false){
    const raw=this.storage.getItem(key(id));
    if(!raw)throw Error('Save not found.');
    const state=read(raw);
    const slot=state._save||{id,worldId:id,name:'Original save',updated:0};
    if(slot.id!==id||!slot.worldId||typeof slot.name!=='string'||!state.people[state.controlled])throw Error('Invalid save.');
    delete state._save;
    return {state:summary?state:this.shared.apply(state),slot};
  }
  list(worldId){
    const list=[];
    for(let i=0;i<this.storage.length;i++){
      const k=this.storage.key(i);
      const id=k?.startsWith(games)?k.slice(games.length):Object.keys(legacy).find(id=>legacy[id]===k);
      if(!id)continue;
      let game;
      try{
        game=this.load(id,true);
        this.unreadable.delete(k);
      }catch{this.unreadable.add(k);continue}
      const {slot,state}=game;
      if(slot.worldId!==worldId)continue;
      const p=state.people[state.controlled];
      list.push({...slot,turn:state.turn,actor:p.name,look:p.look});
    }
    return list.sort((a,b)=>b.updated-a.updated);
  }
  save(slot,state){
    const meta={...slot,updated:Date.now()};
    this.storage.setItem(key(slot.id),JSON.stringify({...this.shared.localState(state),_save:meta}));
    slot.updated=meta.updated;
  }
  start(worldId,title){
    const name=title.trim().slice(0,48);
    if(!name)throw Error('Name this save.');
    if(this.list(worldId).some(x=>x.name.toLowerCase()===name.toLowerCase()))throw Error('This save name is already in use.');
    const id=Object.hasOwn(legacy,worldId)&&this.storage.getItem(key(worldId))===null?worldId:crypto.randomUUID();
    const slot={id,worldId,name},state=this.design(worldId);
    this.save(slot,state);
    return {state,slot};
  }
}
