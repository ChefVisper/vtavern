import {newWorld,regions,local,objects,occupant,tile,distance,SIZE,paint,key,person,tiers,modes,slots,dimensions,relation} from './world.js';
import {advance,range,travel,addEffect,walkable,pathTo,fold} from './engine.js';
import {viewport} from './view.js';
import {icon} from './icons.js';
import {texture,colors,portrait} from './art.js';
import {defaults,choose,fill,endpoint} from './ai.js';

const $=sel=>document.querySelector(sel), panel=$('#panel'), message=$('#message'), target=$('#target');
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const storage='vtavern:hearth:1',settings='vtavern:connection:1';
let state=newWorld(), config={...defaults}, busy=false, controller, toastId, building=false, brush='wall', undo=[];
let saveFailed=false;
try {
  const saved=JSON.parse(localStorage.getItem(storage));
  if(saved?.version===1)state=saved;
  const connection=JSON.parse(sessionStorage.getItem(settings));
  if(connection)Object.assign(config,connection);
}catch{saveFailed=true}
const player=()=>state.people.p;
const face=a=>'<img data-id="'+a.id+'" class="avatar" style="--tone:'+colors[a.look]+'" src="'+portrait(a.look)+'" alt="'+esc(a.name)+'">';
const btn=(doit,html,cls='',title='')=>'<button type="button" data-do="'+doit+'" class="'+cls+'" title="'+esc(title)+'">'+html+'</button>';
const options=(pairs,selected)=>pairs.map(([id,name])=>'<option value="'+esc(id)+'" '+(String(id)===String(selected)?'selected':'')+'>'+esc(name)+'</option>').join('');
const field=(label,name,v='',type='text',max=80)=>'<label>'+label+'<input name="'+name+'" type="'+type+'" maxlength="'+max+'" value="'+esc(v)+'"></label>';
const check=(label,name,v)=>'<label class="check wide"><input type="checkbox" name="'+name+'" '+(v?'checked':'')+'>'+label+'</label>';
const area=(label,name,v,rows=4)=>'<label class="wide">'+label+'<textarea rows="'+rows+'" name="'+name+'" maxlength="4000">'+esc(v)+'</textarea></label>';
const select=(label,name,pairs,val)=>'<label>'+label+'<select name="'+name+'">'+options(pairs,val)+'</select></label>';
const submit=(label='Kaydet')=>'<button class="primary" type="submit">'+icon('Check')+label+'</button>';
const row=html=>'<div class="row">'+html+'</div>';
const sub=html=>'<p>'+html+'</p>';
const list=html=>'<div class="list">'+html+'</div>';
for(const i of document.querySelectorAll('[data-icon]'))i.outerHTML=icon(i.dataset.icon,19);
for(const b of document.querySelectorAll('button')){const label=b.title||b.textContent.trim();if(label)b.setAttribute('aria-label',label)}
const view=viewport($('#board'),()=>state,tap);
function toast(text){
  const box=$('#toast');box.hidden=false;box.textContent=text;clearTimeout(toastId);
  toastId=setTimeout(()=>box.hidden=true,3000);
}
function save(){
  try{localStorage.setItem(storage,JSON.stringify(state));saveFailed=false}
  catch{saveFailed=true;toast('Kayıt yapılamadı. Tarayıcı depolamasını kontrol et.')}
  $('#saved').innerHTML=saveFailed?icon('CircleAlert',16)+' Kaydedilemedi':icon('CloudCheck',17)+' Kaydedildi';
}
function dialog(title,symbol,content,tabs=''){
  panel.innerHTML='<div class="dhead">'+icon(symbol,20)+'<strong>'+esc(title)+'</strong>'+btn('close',icon('X'),'','Kapat')+'</div>'+tabs+'<div class="content">'+content+'<div class="error" role="status"></div></div>';
  if(!panel.open)panel.showModal();
  panel.querySelector('.content').scrollTop=0;
}
function form(title,symbol,html,callback,label='Kaydet'){
  dialog(title,symbol,'<form>'+html+'<hr>'+row(submit(label)+btn('close','Vazgeç'))+'</form>');
  $('#panel form').onsubmit=e=>{
    e.preventDefault();
    try{callback(Object.fromEntries(new FormData(e.currentTarget)))}
    catch(err){$('.error').textContent=err.message}
  };
}
function logRows(entries){
  let turn=0;
  return entries.map(e=>{
    const divider=turn!==e.turn?'<div class="divider">'+e.turn+'. Tur</div>':'';
    turn=e.turn;
    const a=state.people[e.from];
    if(!a)return divider+'<div class="ambient">'+icon('Wind',17)+esc(e.text)+'</div>';
    return divider+'<div class="line" style="--tone:'+colors[a.look]+'">'+face(a)+'<div><b>'+esc(a.name)+'</b>'+
      (e.kind==='act'?'<em>'+esc(e.text)+'</em>':esc(e.text))+'</div></div>';
  }).join('');
}
function render(){
  const p=player(),cast=local(state),time=1170+(state.turn-1)*5;
  const clock=[Math.floor(time/60)%24,time%60].map(n=>String(n).padStart(2,'0')).join(':');
  $('#mini .nodes').innerHTML=regions.map((r,i)=>'<span class="'+(i===state.node?'here':'')+'" title="'+r.name+'">'+icon(r.icon,12)+'</span>').join('');
  $('#place').innerHTML='<strong>'+icon('MapPin',17)+regions[state.node].name+'</strong><small>'+icon('Crosshair',13)+p.x+', '+p.y+' &nbsp;·&nbsp; '+icon('Footprints',13)+range(p)+' AP</small>';
  $('#turn').innerHTML='<strong>Tur '+state.turn+'</strong><small>'+icon(time%1440>=1080||time%1440<360?'Moon':'Sun',14)+clock+'</small>';
  const cycle=cast.slice(cast.indexOf(p)).concat(cast.slice(0,cast.indexOf(p)));
  $('#strip').innerHTML=cycle.map(a=>btn('person:'+a.id,face(a),'',a.name)).join(icon('ChevronRight',13));
  $('#end').innerHTML=busy?icon('Square',15)+' Durdur':(p.plan?'Devam et':'Turu bitir')+icon('SkipForward',17);
  $('#end').setAttribute('aria-label',$('#end').textContent);
  const old=target.value;
  target.innerHTML=options([['','Herkese'],...cast.filter(a=>a!==p).map(a=>[a.id,a.name])],old);
  $('#mode').textContent=config.enabled?'AI açık':'Yerel mod';
  const log=$('#log'); log.innerHTML=logRows(state.log.slice(-50));log.scrollTop=log.scrollHeight;
  $('[data-do="grid"]').classList.toggle('active',state.options.grid);
  for(const b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.dataset.do===(building?'build':'map'));
  $('#chat button').disabled=busy||building||!range(p);
  message.disabled=busy||building||!range(p);
  $('#end').disabled=building;
  $('#end').title=p.plan?'Rotayı sürdür':'Boşluk';
  view.refresh(building);
}
function commit(){save();render()}
async function turn(input={}){
  if(busy||building||panel.open)return;
  const next=structuredClone(state),startNode=state.node;
  controller=new AbortController();busy=true;render();
  const signal=controller.signal;
  let warning='';
  try{
    await advance(next,input,config.enabled?async(s,a,asked,check)=>{
      if(warning)return;
      $('#mode').textContent=a.name+' düşünüyor…';
      try{return await choose(config,s,a,asked,check,signal)}
      catch(err){
        if(signal.aborted)throw err;
        warning=(err.message.startsWith('Model HTTP')?err.message:'Model yanıtı alınamadı')+'. Tur yerel olarak sürdü.';
      }
    }:null);
    if(!signal.aborted){
      state=next;if(input.say)message.value='';
      if(player().x===0&&travel(state,startNode-1,true)||player().x===SIZE-1&&travel(state,startNode+1,true))view.center();
      save();view.follow();
      if(warning)toast(warning);
    }
  }catch(err){toast(signal.aborted?'Tur iptal edildi.':'Tur işlenemedi.');if(!signal.aborted)console.error(err)}
  finally{busy=false;render()}
}
function tap(q){
  if(busy)return;
  const {x,y}=q,t=tile(state,x,y),a=occupant(state,x,y),p=player();
  if(!t)return toast('Bölge değiştirmek için mini haritayı aç.');
  if(building){
    if(!paint(state,x,y,brush))return toast('Karakterin bulunduğu kareyi değiştiremezsin.');
    undo.push([key(x,y),t]);if(undo.length>80)undo.shift();
    save();view.refresh(true);return;
  }
  if(a)return profile(a.id);
  if(['open','door'].includes(t.obj)&&distance(p,q)===1){
    dialog('Kapı','DoorOpen',row(btn('toggle:'+x+':'+y,t.obj==='door'?'Aç':'Kapat')+btn('walk:'+x+':'+y,'Geç','primary')));return;
  }
  if(!range(p))return toast('Uyanmak için turu bitir.');
  if(!walkable(state,x,y,p))return toast(objects[t.obj]+' · Bu kare dolu.');
  if(!pathTo(state,p,q))return toast('Buraya açık bir yol yok.');
  turn({action:t.obj==='chair'?'sit':'walk',x,y});
}
function build(active){
  building=active;const bar=$('#buildbar');bar.hidden=!active;
  if(active){
    bar.innerHTML=btn('done',icon('Check')+' Bitir','primary')+btn('undo',icon('Undo2'),'','Geri al')+
      ['erase',...Object.keys(objects).filter(k=>k!=='open')].map(id=>btn('brush:'+id,
        id==='erase'?icon('Eraser')+' Sil':'<img alt="" src="'+texture(id).toDataURL()+'">'+objects[id],brush===id?'active':'')).join('');
  }else undo=[];
  render();
}
function mapDialog(){
  dialog('Bölge haritası','Map', '<canvas id="bigmap" width="128" height="128"></canvas>'+
    sub('Her bölge 64 × 64 kare. Diğer bölgeler sen oraya varana kadar bekler.')+list(regions.map((r,i)=>
      btn('go:'+i,icon(r.icon,22)+'<span><strong>'+r.name+'</strong><small>'+r.about+'</small></span><small class="push">'+(state.node===i?'Buradasın':'Hızlı seyahat')+'</small>',state.node===i?'active':'')).join('')));
  $('#bigmap').getContext('2d').drawImage($('#mini canvas'),0,0);
}
function orderDialog(){
  const cast=local(state);
  dialog('Tur sırası','ListOrdered',sub('Satırları sürükle veya okları kullan. Sıra döngüseldir. Her tur senden sonra gelen karakterle devam eder.')+
    list(cast.map(a=>'<div class="item order" data-actor="'+a.id+'">'+icon('GripVertical')+face(a)+'<strong class="grow">'+esc(a.name)+'</strong>'+
      btn('up:'+a.id,icon('ArrowUp'),'','Yukarı')+btn('down:'+a.id,icon('ArrowDown'),'','Aşağı')+'</div>').join('')));
  let drag;
  for(const el of panel.querySelectorAll('.order')){
    el.onpointerdown=e=>{
      if(e.target.closest('button'))return;
      drag=el;el.setPointerCapture(e.pointerId);el.classList.add('drag');e.preventDefault();
    };
    el.onpointermove=e=>{
      if(!drag)return;
      const hover=document.elementFromPoint(e.clientX,e.clientY)?.closest('.order');
      if(!hover||hover===drag)return;
      if(hover.getBoundingClientRect().top<el.getBoundingClientRect().top)hover.before(el);else hover.after(el);
      el.setPointerCapture(e.pointerId);
    };
    el.onpointercancel=el.onpointerup=()=>{
      if(!drag)return;
      drag.classList.remove('drag');drag=null;
      reorder([...panel.querySelectorAll('.order')].map(b=>b.dataset.actor));
    };
  }
}
function reorder(ids){
  const ordered=[...ids];
  state.order=state.order.map(id=>state.people[id].node===state.node?ordered.shift():id);commit();
}
function settingsDialog(){
  const o=state.options;
  form('Ayarlar','Settings',row(check('Komşu bölgeleri silik göster','neighbors',o.neighbors)+check('Kare ızgarası','grid',o.grid)+check('Karakter isimleri','labels',o.labels))+
    row(field('Durum kontrolü (tur, 0 kapalı)','interval',o.interval,'number'))+
    '<hr>'+row(check('AI karakterleri etkinleştir','enabled',config.enabled))+
    sub('OpenAI uyumlu sohbet sunucusu kullanılır. Her istek seçilen karakterin bilgilerini ve yakın geçmişini sunucuya gönderir. Sağlayıcı ücret alabilir. Bağlantı bilgileri bu sekmede tutulur.')+
    row(field('API taban adresi','url',config.url,'url',240))+row(field('Model','model',config.model,'text',140))+
    row(field('API anahtarı','key',config.key,'password',500))+
    row(select('Tur başına en fazla istek','budget',[1,2,3,4,5].map(i=>[i,i]),o.budget))+
    sub('Yerel mod temel hareket komutlarını ve hazır konuşmaları kullanır. Durum kontrolü, seçilen AI isteklerine dahildir.')+
    row(btn('help',icon('CircleHelp')+' Yardım')+btn('reset',icon('RotateCcw')+' Yeni oyun','danger')+'<a class="push" href="/classic">Eski sürüm</a>'),d=>{
      if(d.enabled&&!d.model.trim())throw Error('Model adını gir.');
      if(d.url)endpoint(d.url);else if(d.enabled)throw Error('API taban adresi gerekli.');
      if(config.key&&d.key===config.key&&d.url!==config.url)throw Error('Adres değişti. Önce eski anahtarı kaldır.');
      config={enabled:!!d.enabled,url:d.url.trim(),model:d.model.trim(),key:d.key.trim()};
      try{sessionStorage.setItem(settings,JSON.stringify(config))}catch{toast('Bağlantı yalnız bu sayfada tutulacak.')}
      Object.assign(o,{grid:!!d.grid,labels:!!d.labels,neighbors:!!d.neighbors,interval:Math.max(0,Math.floor(+d.interval)),budget:+d.budget});
      panel.close();commit();
    });
}
function castDialog(){
  dialog('Karakterler','Users',list(state.order.map(id=>{
    const a=state.people[id];
    return btn('person:'+id,face(a)+'<span><strong>'+esc(a.name)+'</strong><small>'+regions[a.node].name+' · '+esc(a.mood)+'</small></span><span class="push">'+icon('ChevronRight')+'</span>');
  }).join(''))+row(btn('newperson',icon('UserPlus')+' Yeni karakter','primary')+btn('order',icon('ListOrdered')+' Tur sırası')));
}
function handle(action){
  const [cmd,id,k,v]=action.split(':');
  if(cmd==='close')return panel.close();
  if(busy)return cmd==='end'?controller.abort():toast('Önce turun tamamlanmasını bekle.');
  if(building&&['travel','cast','book','order','settings','person'].includes(cmd))return toast('Önce inşayı bitir.');
  const main=$('main');
  switch(cmd){
    case 'map': main.className='';build(false);view.center(false);return;
    case 'in':return view.scale(1.25);
    case 'out':return view.scale(.8);
    case 'center':return view.center();
    case 'grid':state.options.grid=!state.options.grid;return commit();
    case 'focus':main.classList.toggle('focus');break;
    case 'expand':main.classList.toggle('expanded');$('#log').scrollTop=$('#log').scrollHeight;break;
    case 'build':case 'done':main.classList.remove('expanded');return build(!building);
    case 'undo':{
      const prev=undo.pop();if(!prev)return toast('Geri alınacak değişiklik yok.');
      state.edits[state.node][prev[0]]=prev[1];return commit();
    }
    case 'brush':brush=id;
      for(const el of document.querySelectorAll('#buildbar button'))el.classList.toggle('active',el.dataset.do===action);
      return;
    case 'end':return turn();
    case 'settings':return settingsDialog();
    case 'reset':return dialog('Yeni oyun','RotateCcw',sub('Bu oyunun yerel kaydı ve katalog düzenlemeleri silinecek. Devam edilsin mi?')+row(btn('close','Vazgeç')+btn('confirmreset','Yeni oyun başlat','danger')));
    case 'confirmreset':state=newWorld();message.value='';target.value='';main.className='';panel.close();view.center(false);return commit();
    case 'travel':return mapDialog();
    case 'go':{
      panel.close();
      if(+id!==state.node&&!travel(state,+id))return toast('Geçiş yapılamadı.');
      view.center(false);return commit();
    }
    case 'stand':panel.close();return turn({action:'stand'});
    case 'walk':case 'toggle':panel.close();return turn({action:cmd,x:+id,y:+k});
    case 'order':return orderDialog();
    case 'up':case 'down':{
      const ids=local(state).map(a=>a.id),i=ids.indexOf(id),j=i+(cmd==='up'?-1:1);
      if(j<0||j>=ids.length)return;
      [ids[i],ids[j]]=[ids[j],ids[i]];reorder(ids);return orderDialog();
    }
    case 'cast':return castDialog();
    case 'newperson':return newPerson();
    case 'person':return profile(id,+k||0);
    case 'talk':panel.close();target.value=id;main.className='';message.focus();return;
    case 'book':return catalog(id);
    case 'editdef':return editDefinition(id,k);
    case 'entry':return editEntry(id,k,v);
    case 'remove':return removeEntry(id,k,v);
    case 'edit':return editPerson(id,k);
    case 'lock':{
      const a=state.people[id];a.locked[k]=!a.locked[k];commit();return profile(id,k==='clothes'?2:0);
    }
    case 'fill':return autoFill(id,k);
    case 'help':return dialog('Nasıl oynanır?','CircleHelp',
      '<h3>Hareket</h3>'+sub('Boş bir kareye dokun veya WASD ve yön tuşlarını kullan. Hareket, konuşma ve bekleme birer tur ilerletir. Her adım ve kapı açma 1 AP harcar. Uzak hedefe gitmek için Devam et butonuna bas. Yeni bir hedef rotayı değiştirir.')+
      '<h3>Konuşma</h3>'+sub('Bir karaktere dokunup Konuş seçeneğini kullan veya mesajda ismini yaz. “Alice, yanıma gel”, “Biraz uzaklaş”, “Masada yemek yiyelim” ve “Hadi dışarı çıkalım” komutlarını dene. Ses dokuz kareye ulaşır. Kapılar ve duvarlar sesi keser.')+
      '<h3>Harita ve sıra</h3>'+sub('Haritayı sürükle. Mini haritadan hızlı seyahat edebilirsin. Tur sayacına basarak sırayı düzenle. Boşluk tuşu turu bitirir. İnşa menüsünde önce malzemeyi sonra kareyi seç. Sil aracı mobilyayı veya duvarı kaldırır.')+
      '<h3>Kayıt</h3>'+sub('Bu tarayıcıda tek otomatik kayıt tutulur. Sekme kapanınca API bağlantısı sıfırlanır. Karakter profilindeki dişli, eksik bilgileri yerel eşleştirmeyle veya açık olan modelle tamamlar.'));
  }
}
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-do]');
  if(el)handle(el.dataset.do);
  else if(e.target.matches('#log img[data-id]'))handle('person:'+e.target.dataset.id);
});
$('#chat').onsubmit=e=>{e.preventDefault();if(message.value.trim())turn({say:message.value,target:target.value})};
window.onkeydown=e=>{
  if(panel.open||e.ctrlKey||e.altKey||e.metaKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(e.key==='Escape'){if(building)build(false);$('main').className='';return}
  if(busy||e.repeat)return;
  if(e.key===' '){e.preventDefault();return turn()}
  if(e.key==='b')return handle('build');
  if(building)return;
  const q={w:[0,-1],a:[-1,0],s:[0,1],d:[1,0],ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowDown:[0,1],ArrowRight:[1,0]}[e.key];
  if(q){e.preventDefault();tap({x:player().x+q[0],y:player().y+q[1]})}
};

const catalogs={perks:'Perkler',effects:'Durum etkileri',clothes:'Kıyafetler'};
const tabbar=(items,index,action)=>'<div class="tabs">'+items.map(([key,name])=>btn(action+key,name,String(key)===String(index)?'active':'')).join('')+'</div>';
const symbols={head:'Crown',neck:'Gem',body:'Shirt',coat:'Shirt',hands:'Hand',belt:'Ribbon',legs:'Shirt',feet:'Footprints',ring:'CircleDot'};
function newPerson(){
  const looks=colors.map((_,i)=>'<label style="min-width:38px;flex:0">'+face({id:'',look:i,name:''})+'<input type="radio" name="look" value="'+i+'" '+(!i?'checked':'')+'></label>').join('');
  form('Yeni karakter','UserPlus',row(field('Ad','name','','text',24))+row(looks)+row(area('Karakter tanımı','raw','')),d=>{
    if(!d.name.trim())throw Error('Bir isim gir.');
    const p=player(), id=crypto.randomUUID();
    for(let r=1;r<=12;r++)for(let x=p.x-r;x<=p.x+r;x++)for(let y=p.y-r;y<=p.y+r;y++){
      if(walkable(state,x,y,p)&&!occupant(state,x,y)&&!tile(state,x,y).obj){
        state.people[id]=person(id,d.name.trim(),x,y,state.node,+d.look,d.raw,'');
        state.order.push(id);commit();return profile(id);
      }
    }
    throw Error('Yakınında boş bir kare yok.');
  },'Karakter ekle');
}
function profile(id,tab=0){
  const a=state.people[id],c=state.catalog;
  const tabs=tabbar(Object.entries(['Genel','Ruh hâli','Görünüm','Hafıza','Ham metin']),tab,'person:'+id+':');
  function heading(key,title,actions=''){
    return row('<h3 class="grow">'+title+'</h3>'+actions+
      btn('lock:'+id+':'+key,icon(a.locked[key]?'Lock':'LockOpen',15),a.locked[key]?'active':'','Otomatik düzenleme kilidi')+
      btn('fill:'+id+':'+key,icon('Settings',16),'','Eksikleri tamamla'));
  }
  function group(key,body=false){
    const items=a[key].filter(e=>key!=='perks'||!!c.perks[e.id].body===body);
    const chips=items.map(e=>{
      const def=c[key][e.id],tier=def.levels?.length?' '+tiers[e.tier-1]:'';
      const text=def.name+tier;
      return '<button class="chip" style="--tone:'+def.color+'" title="'+esc(def.desc)+'" data-do="entry:'+id+':'+key+':'+e.id+'">'+esc(text)+
        '<small>'+esc(e.mode||e.left+' tur')+'</small></button>';
    }).join('');
    return heading(key,body?'Fiziksel özellikler':catalogs[key],btn('entry:'+id+':'+key+':'+(body?'physical':'add'),icon('Plus',16),'','Ekle'))+
      row(chips||'<small>Henüz eklenmedi</small>');
  }
  let html='';
  if(tab===0){
    html=row(face(a)+'<div class="grow"><strong>'+esc(a.name)+'</strong><br><small>'+regions[a.node].name+' · '+a.x+', '+a.y+' · '+range(a)+' AP</small></div>'+
      (a.node===state.node&&a!==player()?btn('talk:'+id,icon('MessageCircle',16)+' Konuş','primary'):''))+
      '<hr>'+heading('profile','Kimlik',btn('edit:'+id+':profile',icon('Pencil',15),'','Düzenle'))+
      sub('Yaş '+(a.age||'—')+' &nbsp; · &nbsp; Boy '+(a.height||'—')+' cm &nbsp; · &nbsp; Kilo '+(a.weight||'—')+' kg')+
      '<hr>'+group('perks')+'<hr>'+group('effects');
    if(a.seated&&a===player())html+=row(btn('stand','Ayağa kalk'));
  } else if(tab===1){
    const partners=state.order.filter(v=>v!==id).map(v=>[v,state.people[v].name]);
    html=row('<h3 class="grow">'+esc(a.mood)+'</h3>'+btn('edit:'+id+':mind',icon('Pencil',16)+' Düzenle'))+
      '<h3>Hedef</h3>'+sub(esc(a.goal||'Belirlenmedi'))+'<h3>Motivasyon</h3>'+sub(esc(a.motivation||'Belirlenmedi'))+
      '<hr>'+row(select('Şu kişiye karşı hisleri','other',partners,partners[0][0]))+'<div id="bonds"></div>';
  }else if(tab===2){
    html=group('perks',true)+'<hr>'+heading('clothes','Kıyafetler')+
      '<div class="gear">'+Object.entries(slots).map(([slot,name])=>{
        const item=c.clothes[a.gear[slot]];
        return btn('entry:'+id+':clothes:'+slot,icon(symbols[slot],23)+'<small>'+name+'</small>'+esc(item?.name||'Boş'),'',item?.desc||name);
      }).join('')+'</div>';
  }else if(tab===3){
    html=sub('Bu karakterin tanık olduğu son 32 olay.')+(a.memory.length?logRows(a.memory):sub('Henüz bir anısı yok.'));
  }else{
    html='<form id="raw">'+row(area('Ham karakter tanımı','raw',a.raw,9))+row(check('Model bağlamına ve otomatik düzenlemeye dahil et','include',a.include))+row(submit())+'</form>';
  }
  dialog(a.name,'UserRound',html,tabs);
  if(tab===1){
    const sel=$('[name=other]');
    sel.onchange=()=>{
      const values=relation(a,sel.value);
      $('#bonds').innerHTML=dimensions.map((name,i)=>'<div class="meter"><span>'+name+'</span><progress max="100" value="'+values[i]+'"></progress>'+values[i]+'</div>').join('');
    };sel.onchange();
  }
  if(tab===4)$('#raw').onsubmit=e=>{
    e.preventDefault();
    const form=e.currentTarget.elements;a.raw=form.raw.value;a.include=form.include.checked;
    commit();profile(id);
  };
}
function editPerson(id,section){
  const a=state.people[id],identity=section==='profile';
  const html=identity?row(field('Ad','name',a.name,'text',24))+row(field('Yaş','age',a.age,'number')+field('Boy (cm)','height',a.height,'number')+field('Kilo (kg)','weight',a.weight,'number')):
    row(field('Ruh hâli','mood',a.mood))+row(area('Hedef','goal',a.goal,3))+row(area('Motivasyon','motivation',a.motivation,3));
  form(a.name,'Pencil',html,d=>{
    if(identity&&(!d.name.trim()||['age','height','weight'].some(k=>d[k]&&!(+d[k]>0&&+d[k]<1000))))throw Error('Adı ve sayısal değerleri kontrol et.');
    Object.assign(a,d);commit();profile(id,identity?0:1);
  });
}
async function autoFill(id,section){
  const a=state.people[id];
  if(a.locked[section]){$('.error').textContent='Otomatik düzenleme kilitli.';return}
  const marker=$('.error');
  marker.textContent=config.enabled?'Modelden öneri alınıyor…':'Eşleşme aranıyor…';
  const abort=new AbortController();
  const stop=()=>abort.abort();
  panel.addEventListener('close',stop,{once:true});
  const snapshot=structuredClone(a);
  try{
    const count=await fill(config,state,snapshot,section,abort.signal);
    if(!marker.isConnected||abort.signal.aborted)return;
    if(count){Object.assign(a,snapshot);commit();profile(id,section==='clothes'?2:0)}
    $('.error').textContent=count?count+' eksik bilgi tamamlandı.':'Yeni eşleşme bulunamadı.';
  }catch{marker.textContent='Otomatik düzenleme başarısız. Bağlantıyı kontrol et.'}
  finally{panel.removeEventListener('close',stop)}
}
function editEntry(id,kind,which){
  const a=state.people[id],defs=state.catalog[kind],gear=kind==='clothes',perk=kind==='perks';
  const current=gear?a.gear[which]:a[kind].find(e=>e.id===which)?.id;
  const old=!gear&&a[kind].find(e=>e.id===current);
  const body=which==='physical'||!!defs[current]?.body;
  const valid=Object.entries(defs).filter(([k,o])=>gear?o.slot===which:
    (!perk||!!o.body===body)&&(current?k===current:!a[kind].some(e=>e.id===k)));
  if(!valid.length)return dialog(catalogs[kind],'BookOpen',sub('Eklenebilecek başka kayıt yok.')+row(btn('book:'+kind,'Kataloğu aç')+btn('person:'+id+':'+(body||gear?2:0),'Geri')));
  const pairs=valid.map(([k,o])=>[k,o.name]);
  form(gear?slots[which]:catalogs[kind],'Pencil',row(select('Seçim','item',pairs,current))+'<div id="hint"></div>'+
    (perk?row(select('Durum','mode',modes.map(m=>[m,m]),old?.mode)+select('Seviye','tier',tiers.map((t,i)=>[i+1,t]),old?.tier))+
      sub('Active özelliği benimser. Hidden farkında olmadan yaşar. Resisted özelliğine karşı koyar.'):
      gear?'':row(field('Kalan tur','left',old?.left||1,'number')))+
    (current?row(btn('remove:'+id+':'+kind+':'+which,'Kaldır','danger')):''),d=>{
      if(gear)a.gear[which]=d.item;
      else if(perk){
        const val={id:d.item,mode:d.mode,tier:defs[d.item].levels.length?+d.tier:1};
        if(old)Object.assign(old,val);else a.perks.push(val);
      }else{
        if(+d.left<1||+d.left>9999)throw Error('Süre 1–9999 tur olmalı.');
        if(old)old.left=+d.left;else addEffect(state,a,d.item,+d.left);
      }
      commit();profile(id,body||gear?2:0);
    });
  const item=$('[name=item]'),tier=$('[name=tier]');
  item.onchange=()=>{
    const def=defs[item.value];
    if(tier)tier.parentElement.hidden=!def.levels.length;
    $('#hint').textContent=def.desc+(tier&&def.levels.length?'\n'+def.levels[tier.value-1]:'');
    if(!old&&kind==='effects')$('[name=left]').value=def.duration;
  };
  if(tier)tier.onchange=item.onchange;
  item.onchange();
}
function removeEntry(id,k,v){
  const a=state.people[id];
  if(k==='clothes')delete a.gear[v];else a[k]=a[k].filter(e=>e.id!==v);
  commit();profile(id,k==='clothes'||state.catalog[k][v]?.body?2:0);
}
function catalog(kind='perks'){
  const defs=state.catalog[kind];
  dialog('Katalog','BookOpen',row('<input aria-label="Ara" placeholder="Katalogda ara…" id="search">'+btn('editdef:'+kind,icon('Plus',16)+' Ekle','primary'))+
    '<div class="list" id="results"></div>',tabbar(Object.entries(catalogs),kind,'book:'));
  const search=$('#search');
  search.oninput=()=>{
    const matches=Object.entries(defs).filter(([,o])=>fold(o.name+' '+o.desc).includes(fold(search.value)));
    $('#results').innerHTML=matches.map(([id,o])=>btn('editdef:'+kind+':'+id,
      '<div class="grow"><strong style="color:'+o.color+'">'+esc(o.name)+(o.levels?.length?' · I–V':'')+(o.slot?' · '+slots[o.slot]:'')+(o.duration?' · '+o.duration+' tur':'')+'</strong><small>'+esc(o.desc)+'</small></div>'+icon('Pencil',15))).join('')||sub('Eşleşme bulunamadı.');
  };search.oninput();
}
function editDefinition(kind,id){
  const defs=state.catalog[kind],o=defs[id]||{color:'#eac37d',duration:4},perk=kind==='perks';
  form(catalogs[kind],'BookOpen',row(field('Ad','name',o.name,'text',40)+field('Renk','color',o.color,'color'))+
    row(area('Açıklama','desc',o.desc,3))+(perk?row(check('Fiziksel özellik','body',o.body)+check('Seviyeli','leveled',o.levels?.length))+
      '<div id="levels" class="list">'+tiers.map((t,i)=>field('Seviye '+t,'l'+i,o.levels?.[i],'text',180)).join('')+'</div>':
      kind==='effects'?row(field('Varsayılan tur','duration',o.duration,'number')):
      row(select('Kıyafet yuvası','slot',Object.entries(slots),o.slot))),d=>{
      const def={name:d.name.trim(),desc:d.desc.trim(),color:d.color};
      if(!def.name||!def.desc)throw Error('Ad ve açıklama gerekli.');
      if(perk){
        def.body=!!d.body;def.levels=d.leveled?tiers.map((_,i)=>d['l'+i].trim()):[];
        if(def.levels.some(v=>!v))throw Error('Her seviyenin anlamını gir.');
      }else if(kind==='effects'){
        def.duration=+d.duration;
        if(!Number.isInteger(def.duration)||def.duration<1||def.duration>9999)throw Error('Süre 1–9999 tur olmalı.');
      }else{
        if(o.slot&&d.slot!==o.slot&&Object.values(state.people).some(a=>a.gear[o.slot]===id))throw Error('Önce bu kıyafeti karakterlerden çıkar.');
        def.slot=d.slot;
      }
      defs[id||crypto.randomUUID()]=def;commit();catalog(kind);
    });
  if(perk){
    const toggle=$('[name=leveled]');
    toggle.onchange=()=>$('#levels').hidden=!toggle.checked;toggle.onchange();
  }
}

// Initial render. The inn opens framed around the common room.
if(!saveFailed)save();
render();
if(state.turn>1)view.center();
