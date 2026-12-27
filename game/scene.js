export const bearings={
  N:[0,-1,'North'],NE:[1,-1,'Northeast'],E:[1,0,'East'],SE:[1,1,'Southeast'],
  S:[0,1,'South'],SW:[-1,1,'Southwest'],W:[-1,0,'West'],NW:[-1,-1,'Northwest']
};
export function direction(a,b){
  const dx=b.x-a.x,dy=b.y-a.y;
  if(!dx&&!dy)return a.facing||'S';
  return Object.keys(bearings)[(Math.round(Math.atan2(dx,-dy)*4/Math.PI)+8)%8];
}
export function turnTo(a,facing){
  if(!Object.hasOwn(bearings,facing))throw Error('Choose a compass direction.');
  a.facing=facing;
}
// Directions use screen coordinates, with north at the top of the map.
export function sideOf(actor,observer){
  const [x,y]=bearings[actor.facing||'S'];
  const dot=x*(observer.x-actor.x)+y*(observer.y-actor.y);
  return dot>0?'front':dot<0?'back':'side';
}
export const inView=(observer,actor)=>sideOf(observer,actor)!=='back';
export function facial(text){
  return /smil|smirk|grin|wink|frown|sneer|blush|eyebrow|eyes?\b|glanc|gaze|expression|teeth|tongue|mouth|grimac|pout|lip[s]?\b|winc|blink|gülüm|gulum|sırıt|sirit|göz|goz|kaş|dudak|surat|yüzü|yuzu|bakış|sırı[tş]|tebessüm|tebessum|gülüş|gulus|ağzı|dişleri/i.test(text);
}
export function canReadGesture(observer,actor,text){
  return observer===actor||inView(observer,actor)&&(sideOf(actor,observer)!=='back'||!facial(text));
}
export function mainId(s){return s.people[s.mainCharacter]?s.mainCharacter:s.controlled}
export function identity(s,a){return a.name==='You'&&mainId(s)!==a.id?'Traveler':a.name}
export function clock(s){
  const total=s.time?.minutes??1170+5*(s.turn-1),hour=Math.floor(total/60)%24;
  const hhmm=[hour,total%60].map(n=>String(n).padStart(2,'0')).join(':');
  const period=hour<5?'Night':hour<7?'Dawn':hour<12?'Morning':hour<17?'Afternoon':hour<20?'Evening':'Night';
  return {day:1+Math.floor(total/1440),time:hhmm,period,minutesPerTurn:s.time?.step??5};
}
export function setTime(s,day,time,step){
  if(!Number.isInteger(day)||day<1||day>999999||!Number.isInteger(step)||step<0||step>1440||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Check day, time and minutes per turn.');
  const [h,m]=time.split(':').map(Number);
  s.time={minutes:(day-1)*1440+h*60+m,step};
}
export function tick(s){
  s.time??={minutes:1170+5*(s.turn-1),step:5};
  s.time.minutes+=s.time.step;
}
