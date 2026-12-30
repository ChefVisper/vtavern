// The visual cut belongs to a definition, not a character or save slot.
export const cuts={
  head:['Felt brim','Sun hat','Knit cap','Circlet'],
  neck:['Pendant','Scarf','Bow','Choker'],
  coat:['Cloak','Field jacket','Cardigan','Long coat'],
  body:['Collared shirt','Puff sleeves','Stripes','Laced tunic'],
  vest:['Camisole','Tank','Ribbed','Wrap'],
  hands:['Gloves','Mittens','Cuffs','Wraps'],
  belt:['Buckle','Sash','Satchel','Chain'],
  legs:['Trousers','Pleated skirt','Cargo','Culottes'],
  lining:['Tights','Shorts','Stockings','Leggings'],
  underwear:['Briefs','Boxers','Contrast band','Scalloped'],
  feet:['Boots','Slippers','Lace-ups','Sandals'],
  ring:['Signet','Braided bracelet','Bangles','Gem cuff']
};
const legacy={jacket:1,cardigan:2,raincoat:3,blouse:1,scarf:1,mittens:1,bracelet:1,shorts:1,slippers:1,skirt:1,gardenHat:1};
export const stockDyes={
  cloak:'#38749a',belt:'#855041',shirt:'#f2ddb4',jacket:'#a86b41',pants:'#53536a',glove:'#955840',
  charm:'#70cdc8',boots:'#894736',ring:'#f0be5f',vest:'#e2d5ca',briefs:'#c9b6a4',tights:'#644c70',
  shorts:'#cbac83',skirt:'#347b69',cap:'#417e64'
};
export function cutOf(id,item){
  return Number.isInteger(item?.cut)&&item.cut>=0&&item.cut<4?item.cut:legacy[id]??0;
}
export function dyeOf(id,item){
  if(item?.color==='#d9bd94'&&item.cut==null&&stockDyes[id])return stockDyes[id];
  return /^#[\da-f]{6}$/i.test(item?.color)?item.color:stockDyes[id]||'#81798a';
}
export function collection(){
  return Object.fromEntries([
    ['woolCap','Winter cap','head',2,'#c45850','A folded wool cap with a cream pompom.'],
    ['circlet','Star circlet','head',3,'#dfae55','Hammered gold with a turquoise stone.'],
    ['bow','Cherry bow','neck',2,'#c74650','A wide red ribbon tied in a bow.'],
    ['choker','Velvet choker','neck',3,'#88496d','A fitted velvet band with a gold clasp.'],
    ['stripe','Harbor sweater','body',2,'#36868b','Cream stripes across deep teal wool.'],
    ['tunic','Laced tunic','body',3,'#ae5f3f','A russet tunic with cream cross lacing.'],
    ['tank','Fog tank','vest',1,'#a5baca','Soft jersey with broad straps.'],
    ['rib','Ribbed undershirt','vest',2,'#7d9c82','Fine vertical ribs in sage cotton.'],
    ['wrap','Wrap top','vest',3,'#c08585','A crossover front with a contrasting edge.'],
    ['cuffs','Leather cuffs','hands',2,'#844637','Burnished leather at both wrists.'],
    ['wraps','Hand wraps','hands',3,'#ced2b4','Layered linen strips tied at the wrist.'],
    ['sash','Festival sash','belt',1,'#cf5141','Crimson silk with two loose tails.'],
    ['pouch','Utility belt','belt',2,'#9d623e','A broad belt with a brass-fastened pouch.'],
    ['chain','Chain belt','belt',3,'#dda94c','Linked gold discs with a hanging tassel.'],
    ['cargo','Trail cargo pants','legs',2,'#577858','Reinforced knees and deep pockets.'],
    ['culottes','Culottes','legs',3,'#74518b','Wide cropped trousers of plum linen.'],
    ['stockings','Knee socks','lining',2,'#d2ac81','Knit socks with twin stripes.'],
    ['leggings','Stirrup leggings','lining',3,'#476480','Navy stretch fabric with side piping.'],
    ['boxers','Linen boxers','underwear',1,'#667d9d','Loose linen with stitched hems.'],
    ['band','Sport briefs','underwear',2,'#688480','A contrast stripe at the waist.'],
    ['scallop','Scallop shorts','underwear',3,'#a27b95','Shorts with scalloped trim.'],
    ['laceups','Lace-up shoes','feet',2,'#a04a46','Lacquered red shoes with cream laces.'],
    ['sandals','Strap sandals','feet',3,'#ba8148','Tan leather straps and dark soles.'],
    ['bangles','Copper bangles','ring',2,'#dc9252','Two slender copper bands.'],
    ['gemCuff','Amethyst cuff','ring',3,'#a873d0','A faceted stone on a gold cuff.']
  ].map(([id,name,slot,cut,color,desc])=>[id,{name,slot,cut,color,desc}]));
}
