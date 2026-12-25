// Room bounds are inclusive. Shared partitions are drawn before the doors.
export const rooms = [
  ['Balcony',17,15,27,18],['Sitting room',17,20,27,29],
  ['Bedroom 2',29,20,36,29],['Bedroom 1',38,20,47,29],
  ['En suite',45,20,47,24],['Hall',17,31,47,33],
  ['Living room',17,35,27,44],['Entry',29,34,34,44],
  ['WC',29,39,31,41],['Kitchen',36,35,47,44],['Bathroom',44,35,47,39]
];
export function roomAt(x,y){
  return rooms.findLast(([,l,t,r,b])=>x>=l&&x<=r&&y>=t&&y<=b)?.[0]||'Garden';
}
export const houseRegion = [{name:'Willow House',icon:'Castle',about:'Home and garden',spawn:[22,39]}];
export const categories = {
  Structure:{wall:'Wall',door:'Door',window:'Window',rail:'Railing'},
  Floors:{floor:'Oak boards',rug:'Persian rug',stone:'Stone',grass:'Grass',ceramic:'Ceramic tile',parquet:'Parquet',runner:'Woven carpet'},
  Furniture:{chair:'Chair',table:'Dining table',sofa:'Sofa',bed:'Bed',dresser:'Dresser',shelf:'Bookcase',desk:'Desk',tv:'TV',stool:'Stool'},
  Kitchen:{fridge:'Fridge',oven:'Stove',sink:'Sink',counter:'Counter',bar:'Bar',cupboard:'Cupboard'},
  Bath:{toilet:'Toilet',bath:'Tub',shower:'Shower',washer:'Washer',mirror:'Mirror'},
  Decor:{lamp:'Wall lamp',hearth:'Fireplace',plant:'Potted plant',flowers:'Flowers',clock:'Clock',picture:'Painting',light:'Floor lamp'},
  Outdoors:{tree:'Pine',well:'Well',fire:'Campfire',stall:'Awning',barrel:'Barrel',crate:'Crate',hedge:'Hedge',bench:'Bench'}
};
export const seats=['chair','sofa','stool','bench'];
export function furnish(put,rect){
  function row(y,l,r,kind='wall'){for(let x=l;x<=r;x++)put(x,y,kind)}
  function col(x,t,b,kind='wall'){for(let y=t;y<=b;y++)put(x,y,kind)}
  function set(kind,...pairs){for(const [x,y] of pairs)put(x,y,kind)}
  rect(14,13,37,35,'grass');rect(30,46,3,18,'stone');
  rect(16,19,33,27,'floor');rect(16,14,13,5,'stone');
  rect(17,20,11,10,'parquet');rect(36,35,12,10,'ceramic');
  rect(29,39,3,3,'ceramic');rect(45,20,3,5,'ceramic');
  rect(18,32,29,1,'runner');rect(33,35,1,9,'runner');
  rect(19,37,6,5,'rug');rect(20,23,5,4,'runner');rect(31,23,4,5,'runner');rect(40,23,3,5,'rug');
  row(14,16,28,'rail');col(16,15,18,'rail');col(28,15,18,'rail');
  for(const y of [19,30,45])row(y,16,48);
  for(const x of [16,48])col(x,19,45);
  for(const x of [28,37])col(x,20,29);
  row(34,16,28);row(34,35,48);col(28,35,44);col(35,35,44);
  col(44,20,25);row(25,44,47);col(43,35,40);row(40,43,47);
  col(32,38,42);row(38,29,32);row(42,29,32);
  set('door',[22,19],[23,30],[32,30],[41,30],[44,23],[22,34],[39,34],[45,34],[32,40],[31,45]);
  for(const x of [19,25,32,34,40,42,46])put(x,19,'window');
  for(const x of [19,20,25,26,39,40,45])put(x,45,'window');
  for(const y of [23,26,32,38,41])put(16,y,'window');
  for(const y of [21,28,32,37,42])put(48,y,'window');
  set('lamp',[21,19],[27,30],[36,30],[42,30],[21,34],[30,45],[32,45],[37,34]);
  // Balcony and formal sitting room.
  row(15,17,19,'flowers');row(15,24,26,'bench');set('plant',[17,18],[27,18],[17,20],[27,29]);
  set('table',[20,17],[22,25],[23,25]);set('chair',[19,17],[21,17],[22,27],[23,27]);
  row(21,17,18,'shelf');row(22,21,24,'sofa');set('hearth',[26,24]);set('clock',[26,20]);
  set('picture',[17,24],[23,20]);set('light',[20,22],[25,22]);row(29,17,19,'shelf');
  // Bedrooms and the private washroom.
  for(const x of [30,39]){
    set('bed',[x,21],[x+1,21]);set('light',[x-1,21],[x+2,21]);row(29,x-1,x+1,'dresser');
    set('desk',[x+4,26]);set('chair',[x+4,27]);set('plant',[x+5,29]);set('picture',[x+3,20]);
  }
  set('shower',[47,20],[47,35]);set('sink',[45,20],[44,38],[29,39],[40,35]);
  set('mirror',[46,20],[44,37]);set('toilet',[47,24],[29,41],[47,39]);set('bath',[47,37],[47,38]);set('washer',[44,39]);
  // Common room, entry and dining kitchen.
  row(36,18,20,'shelf');row(36,24,26,'dresser');row(42,20,24,'sofa');
  set('tv',[22,36]);set('hearth',[17,40]);set('light',[19,42],[25,42]);
  set('table',[21,40],[22,40]);set('plant',[17,35],[27,35],[17,44],[27,44],[17,31],[47,33],[29,44],[34,44]);
  set('flowers',[25,36],[18,33],[34,36],[42,44]);set('clock',[30,35]);row(37,29,31,'dresser');
  row(35,36,38,'counter');set('fridge',[36,35]);set('oven',[38,35]);row(35,41,42,'cupboard');
  row(39,37,39,'counter');set('stool',[37,40],[39,40]);
  row(42,42,44,'table');set('chair',[42,41],[44,41],[42,43],[44,43],[41,42],[45,42]);
  for(const x of [15,49])col(x,22,42,'hedge');
  row(47,17,27,'hedge');row(47,35,47,'hedge');
  set('bench',[26,46],[27,46],[36,46],[37,46]);set('flowers',[29,46],[33,46]);
}
