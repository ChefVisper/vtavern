// Only gameplay belongs to undo. Catalog definitions, UI preferences and
// shared author notes stay live when loading an earlier frame.
function snapshot({catalog,options,notes,worldContext,...world}){
  return JSON.stringify(world);
}
// A different save may have withdrawn a global entry while this tab was
// closed. Do not restore an old frame that points to an unavailable definition.
function compatible(frame,catalog){
  const {people}=JSON.parse(frame.data);
  return Object.values(people).every(a=>Object.values(a.gear).every(id=>Object.hasOwn(catalog.clothes,id))&&['perks','effects'].every(kind=>
    a[kind].every(item=>Object.hasOwn(catalog[kind],item.id))));
}
export class Timeline {
  constructor(state,store,slot=state.world){
    this.store=store;
    this.key='vtavern:timeline:'+slot;
    this.frames=[{data:snapshot(state),kind:'start'}];
    this.at=0;
    try{
      const saved=JSON.parse(store?.getItem(this.key));
      if(saved?.frames?.[saved.at]?.data===this.frames[0].data){
        let first=saved.at,last=saved.at;
        while(first>0&&compatible(saved.frames[first-1],state.catalog))first--;
        while(last+1<saved.frames.length&&compatible(saved.frames[last+1],state.catalog))last++;
        this.frames=saved.frames.slice(first,last+1);this.at=saved.at-first;
      }
    }catch{/* A full or unavailable store never blocks play. */}
  }
  get current(){return this.frames[this.at]}
  get canRetry(){return this.at>0&&this.current.kind==='round'}
  persist(){
    if(!this.store)return;
    try{
      // A short reload buffer. Keep the longer timeline in memory.
      let start=this.at,end=this.at+1,total=this.current.data.length;
      while(start>0&&total+this.frames[start-1].data.length<=540000)total+=this.frames[--start].data.length;
      while(end<this.frames.length&&total+this.frames[end].data.length<=540000)total+=this.frames[end++].data.length;
      this.store.setItem(this.key,JSON.stringify({frames:this.frames.slice(start,end),at:this.at-start}));
    }catch{try{this.store.removeItem(this.key)}catch{}}
  }
  save(state,kind='edit',input){
    const data=snapshot(state);
    if(data===this.current.data)return;
    this.frames.length=this.at+1;
    const retry=kind==='retry';
    const frame={data,kind:retry?'round':kind,input,attempt:retry?(this.current.attempt||0)+1:0};
    if(retry||kind.startsWith('bond:')&&this.current.kind===kind)this.frames[this.at]=frame;
    else{
      this.frames.push(frame);
      if(this.frames.length>31)this.frames.shift();
      this.at=this.frames.length-1;
    }
    this.persist();
  }
  read(s,i){
    return {...JSON.parse(this.frames[i].data),catalog:s.catalog,notes:s.notes,worldContext:s.worldContext,options:s.options};
  }
  jump(state,i){
    if(!this.frames[i])return state;
    this.at=i;this.persist();return this.read(state,i);
  }
  retry(state){
    if(!this.canRetry)return;
    const base=this.read(state,this.at-1);
    base.retry=(this.current.attempt||0)+1;
    return base;
  }
}
