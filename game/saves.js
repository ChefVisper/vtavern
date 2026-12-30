import {indexLog} from './journal.js';
import {direction} from './scene.js';
import {initialActions,migrateDistances} from './actions.js';
import {newWorld,extraClothes} from './world.js';
const original={
  "Çamlık": "Pinewood",
  "Eski kamp alanı": "Old campsite",
  "Köz Hanı": "Ember Inn",
  "Taverna ve avlusu": "Tavern and courtyard",
  "Pazar Yeri": "Market Square",
  "Köy meydanı": "Village center",
  "Başkalarının ihtiyaçlarını fark eder, kolayca yardım teklif eder.": "Notices when others need help and offers it freely.",
  "Sabırsızdır. Küçük aksiliklerde bile sesi yükselebilir.": "Impatient. Even small setbacks can make their voice rise.",
  "Çabuk gerilir.": "Gets tense easily.",
  "Sabrını erken kaybeder.": "Runs out of patience quickly.",
  "Sert çıkışlar yapar.": "Snaps at people.",
  "Sıklıkla öfkesine yenilir.": "Often gives in to anger.",
  "En ufak terslikte parlar.": "Explodes at the smallest setback.",
  "Yakın olduğu kişilerin başkalarıyla ilgilenmesini kıskanır.": "Feels threatened when someone close gives others attention.",
  "Bazen huzursuz olur.": "Occasionally uneasy.",
  "İlgiyi paylaşmakta zorlanır.": "Struggles to share attention.",
  "Rakiplerini sorgular.": "Questions perceived rivals.",
  "Sık sık sahiplenici davranır.": "Frequently possessive.",
  "Kıskançlığı kararlarını yönetir.": "Jealousy dominates decisions.",
  "Kır çiçeklerine dikkat eder, bitkilerle ilgilenir.": "Notices wildflowers and cares for plants.",
  "Bir bahsi geri çevirmekte çok zorlanır.": "Has difficulty turning down a wager.",
  "Gerektiğinde konuşmayı, diğer zamanlarda dinlemeyi tercih eder.": "Listens first and speaks when necessary.",
  "Uzun boylu.": "Tall in stature.",
  "Atletik yapılı.": "An athletic build.",
  "Hareket mesafesi iki kare azalır.": "Moves two fewer tiles per turn.",
  "Dengesi bozuk. Bir kare daha az yürür.": "Unsteady. Moves one fewer tile.",
  "Yaralı olduğu için yavaş hareket eder.": "Moves three fewer tiles due to injury.",
  "Tur başına yalnız bir kare ilerleyebilir.": "Can only move one tile per turn.",
  "Uyanana kadar hareket edemez ve konuşamaz.": "Cannot act or speak until awake.",
  "Sıcakkanlı ve konuşkan davranır.": "Warm and talkative.",
  "Terlemiş ve rahatsız.": "Sweaty and uncomfortable.",
  "Deri çizme": "Leather boots",
  "Çamurlu patikalar için kalın tabanlı.": "Thick soles for muddy trails.",
  "Keten gömlek": "Linen shirt",
  "Bol kesim, kırık beyaz.": "Loose, off-white linen.",
  "Kumaş pantolon": "Trousers",
  "Koyu gri dokuma.": "Dark gray weave.",
  "Gezgin pelerini": "Travel cloak",
  "Gümüş tokalı bir yol pelerini.": "A road cloak with a silver clasp.",
  "Deri kemer": "Leather belt",
  "Pirinç tokalı.": "Brass buckle.",
  "Ay kolyesi": "Moon pendant",
  "İnce gümüş zincir.": "A thin silver chain.",
  "Keçe şapka": "Felt hat",
  "Geniş kenarlı.": "Wide brim.",
  "Eldiven": "Gloves",
  "İçi yünlü deri eldiven.": "Wool-lined leather.",
  "Mühür yüzüğü": "Signet ring",
  "Üstünde bir kuş işlemesi var.": "Engraved with a bird.",
  "Sakin": "Calm",
  "Sen": "You",
  "Köye yeni ulaşmış bir gezgin.": "A traveler new to the village.",
  "Geceyi geçirecek bir yer bul.": "Find a room for the night.",
  "26 yaşında bir çiçekçi. Katie ile eski dost. Biraz kıskanç, ama bunu henüz fark etmedi.": "A 26-year-old florist and longtime friend of Katie. Has yet to recognize her own jealousy.",
  "Kayıp gümüş zarı bul.": "Find the missing silver die.",
  "Meraklı": "Curious",
  "Han sahibinin yeğeni. Alice ile sık sık zar oynar.": "Niece of the innkeeper. Often plays dice with Alice.",
  "Alice’i bir el daha oynamaya ikna et.": "Convince Alice to play one more round.",
  "Neşeli": "Cheerful",
  "Hancı. Lafı uzatmaz. Kapanıştan önce bardakları toplar.": "A terse innkeeper. Collects the glasses before closing time.",
  "Tezgâhı temizle, konuklarla ilgilen.": "Wipe down the bar and check on guests.",
  "Meşgul": "Busy",
  "Gezgin ozan. Şarkı sözlerini kimseye göstermiyor.": "A traveling bard. Keeps his lyrics to himself.",
  "Bu geceki şarkıyı bitir.": "Finish the song for tonight.",
  "Dalgın": "Distracted",
  "Orman bekçisi. John ile birlikte yolculuk ediyor.": "A forest ranger traveling with John.",
  "Yarın için erzak topla.": "Gather provisions for tomorrow.",
  "Yorgun": "Tired",
  "Yolculardan haber toplayan bir avcı.": "A hunter who collects news from travelers.",
  "Kamp ateşini canlı tut.": "Tend the campfire.",
  "Pazarda baharat satıyor.": "A spice seller at the market.",
  "Dükkânı kapat.": "Close up shop.",
  "Yağmur dindi. Ocaktaki odunların çıtırtısı hanı dolduruyor.": "The rain has stopped. Logs crackle in the hearth.",
  "Katie, gümüş zarımı gördün mü? Az önce buradaydı.": "Katie, have you seen my silver die? It was right here.",
  "Masadan yuvarlandı. Şöminenin altına baktın mı?": "It rolled off the table. Have you checked under the fireplace?",
  "tezgâha iki kupa bırakıyor.": "sets two mugs on the bar."
};
export function upgrade(s){
  if(!s||![1,2].includes(s.version))throw Error('Unsupported save');
  if(s.version===1){
    const translate=v=>Object.hasOwn(original,v)?original[v]:v;
    for(const a of Object.values(s.people)){
      for(const key of ['name','raw','goal','mood'])a[key]=translate(a[key]);
      a.pins='';a.facts=[];
    }
    for(const category of Object.values(s.catalog))for(const def of Object.values(category)){
      def.name=translate(def.name);def.desc=translate(def.desc);
      if(def.levels)def.levels=def.levels.map(translate);
    }
    s.catalog.clothes={...newWorld().catalog.clothes,...s.catalog.clothes};
    s.world='inn';s.notes='';s.version=2;
  }
  for(const k of ['needs','dna','feelings'])s.catalog[k]??={};
  s.catalog.actions??=initialActions();
  s.catalog.actions.brushTeeth??=initialActions().brushTeeth;
  for(const def of Object.values(s.catalog.actions)){
    migrateDistances(def);migrateDistances(def.local);
  }
  for(const draft of s.discoveries||[])migrateDistances(draft);
  const names=new Set(Object.values(s.catalog.clothes).map(o=>o.name.toLowerCase()));
  for(const [id,o] of Object.entries(extraClothes()))if(!names.has(o.name.toLowerCase()))s.catalog.clothes[id]??=o;
  for(const pair of s.activities||[]){pair.key??=crypto.randomUUID();migrateDistances(pair.definition)}
  s.tags??=[];s.pending??={};
  if(!s.people[s.controlled])s.controlled=s.people.p?'p':s.order[0];
  s.options.hearing??='classic';s.options.overlay??=false;
  s.sequence??=0;
  s.time??={minutes:1170+(s.turn-1)*5,step:5};
  s.worldContext??='';
  for(const actor of Object.values(s.people)){
    migrateDistances(actor.plan?.definition);migrateDistances(actor.lastActivity);
    actor.facing??=direction(actor,s.people[s.controlled]);
    actor.publicCard??=false;
  }
  indexLog(s);
  return s;
}
