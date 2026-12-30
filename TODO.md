# vTavern geliştirme listesi

## v0.11.1 · Mesafe, süresiz etkiler ve duvar dönüşleri

- [x] Duvar köşelerindeki süsü kaldır. Taş dokusunu köşe, T ve dört yönlü birleşimlerde kesintisiz sürdür.
- [x] Kıyafetsiz alanlarda haritada ve Outfit ekranında karakterin kendi ten rengini kullan.
- [x] Aksiyonların alt ve üst mesafesini ayrı ayrı ayarla. Eski kayıtları, rotaları ve iki yapay zekâ modunu destekle.
- [x] Süresiz etkileri hem katalogda hem karakterde açıp kapat. Kalan tur sayısını sakla.

## v0.11.0 · Piksel çizimler, inşa ve giysiler

- [x] 47 karo çizimini 32 × 32 piksel olarak yenile. Dikey, yatay ve köşe bağlantılarını test et.
- [x] Çok kareli mobilyaları ve köşe koltuklarını ekle. Geçerli konumları yeşil, engelleri kırmızı göster. Döndürme, grup silme ve geri almayı fare ve dokunmatik ekranlarda denetle.
- [x] Harita ve Outfit için aynı 32 × 46 karakter çizimini kullan. 12 bölme için dörder görünüm, renk seçimi ve canlı önizleme ekle.
- [x] Eski kayıtları ve kullanıcı kıyafetlerini koru. Live görüş alanı dışındaki nesnelerin gölge ve bağlantılarını gizle.

## v0.10.2 · Odalar, eşikler ve çevre bilgisi

- [x] Willow House haritasındaki 11 bölgeyi, 10 kapıyı ve koridor ile antre arasındaki açık geçişi kontrol et.
- [x] Advanced görüşte kapalı kapıların ve duvar lambalarının arkasını gizle. Önceki davranış için ayrı bir ayar ekle.
- [x] V1 ve V2 isteklerinde karakterin şu an bulunduğu alanı, rotanın hedefini ve kapı eşiğini ayır.
- [x] V2 Prompt manager içine ayrı ayrı düzenlenebilen konum, eşya, zemin ve yapı blokları ekle.
- [x] Continue ile geçmiş mesajlarda kaydedilmiş konumu kullan. Live modunda yalnızca sesi duyulan kişinin konumunu gizle.

## v0.10.1 · Sohbet ve karakter geçişleri

- [x] Continue ile düz metin, alıntılı diyalog ve önceki JSON biçimini kullanabilme.
- [x] Hareket komutlarını günlük anlatımdan ayırma ve yarım kalan rotalarda yazılan mesajı saklama.
- [x] General içinde sohbetten aksiyon başlatmayı kapatma ve kayıt başına Max AP belirleme.
- [x] Kontrol ve ana karakter değişince geçmişteki anlatımı, konuşmacıyı ve kıyafet adlarını doğru kişiye bağlama.
- [x] Gemini ve uyumlu sağlayıcıların tanınan parametre veya bağlam hatalarında aynı turu tek düzeltmeyle yeniden deneme.

## v0.10.0 · Karakterler, bakış açısı ve sohbet

- [x] Omniscient, Live ve God modları. Ana karakteri sabitleyince kontrol başka karaktere geçse bile anlatımda aynı kişi “you” olarak kalır.
- [x] Self seçeneği, aynı anda süren bağımsız aksiyonlar ve her aksiyonu ayrı bitirme. Self sürerken boş turda AI çağrısını koruma.
- [x] Mind içinde özel ihtiyaç, DNA ve kişiye yönelik duygu tanımları. Elle düzenleme, AI taslağı ve cihazdaki diğer hikâyelerle tanım paylaşımı.
- [x] Önem ve güven puanlarını hafıza seçimine katma. Uzun vadeli ilke ve kısa planı ayırma. Yeni anı, niyet ve özel düşünce taslakları. Düşünceleri düzenleme, gizleme ve silme.
- [x] User olarak sahneye müdahale etme. Continue ile taslağı veya önceki mesajı genişletme. Normal turda oyuncu adına yanıtı ayrı bir seçenekle açma.
- [x] Light ve Full kıyafet bilgisi, açıkta kalan iç katmanlar ve mesaj biçimlendirme.
- [x] Changes panelinde gerçekleşen puan farkı, önceki değer, yeni değer ve sebep. Live modunda yalnızca kontrol edilen karakterin değişimlerini gösterme.

## v0.9.0 · V1 Classic ve V2 Director

- [x] General → AI system ile eski kayıtları ve özel V1 promptunu koruyarak sürüm değiştir. V1 varsayılan olarak kalır.
- [x] V2 içinde 18 hazır bloğu ayrı ayrı aç, kapat, düzenle ve sırala. Özel blok ve değişken ekle. Beş başlangıç profilini özelleştir ve kopyalarını sakla.
- [x] AI Inspector ile karakterin algısını, gönderilen isteği, sahne yanıtını, komut sonucunu ve değişiklikleri incele.
- [x] Full AI, Hybrid ve Economy için yanıt, arka plan, eş zamanlı istek, hafıza, geçmiş ve token bütçelerini ayarla.
- [x] Mind → V2 içinde sekiz kişilik eksenini, on ihtiyacı, niyetleri, saatlik programı, eşyaları ve yedi anı türünü düzenle. Özel düşünceleri incele.
- [x] Duyanlarla sınırlı söylenti aktarımı, yemek hazırlama aşamaları, eşya verme ve tüketme, otomatik oda rotaları ve hava durumunu kullan.

Aşağıdaki sürümler geliştirme hedefleridir. Bazı özelliklerin ilk sürümleri V2 içinde kullanılabilir. İşaretsiz maddeler, o özelliğin kapsamını genişletmek için kalan işleri de içerir.

## v0.8.1 · Model uyumluluğu ve görüş

### Model ayarları

- [x] **Sayısal başlangıç değerleri.** Parameters sekmesi bağlamı, çıktı sınırını ve etkin örnekleme değerlerini gösterir. Form ve istek önizlemesi aynı model profilini kullanır. Alanı temizlemek önerilen değeri geri getirir.
- [x] **Model özelliklerini al.** Fetch models ile gelen destek listesi ve token sınırları, sağlayıcı bunları bildiriyorsa seçilen modelle birlikte cihazda kalır. Desteklenmeyen alanlar gizlenir.
- [x] **Thinking seviyeleri.** Auto, None, Min, Low, Medium, High ve Max arasından seçim yapılır. Sağlayıcıya gönderilecek karşılık menünün altında görünür. Ayarlanamayan modellerde efor alanı gönderilmez.
- [x] **Uyumluluk hatalarını yönet.** HTTP 400 veya 422 belirli bir alanı reddederse istek o alan düzeltilerek en fazla bir kez tekrarlanır. Last sent, son gövdeyi ve değiştirilen alanı gösterir.

### Görüş ve tur akışı

- [x] **Üç görüş modu.** Settings → Vision içinde Everything aktif bölgenin tamamını, Classic eski ön yarım alanı, Advanced yakın kare ile ileri koninin birleşimini kullanır.
- [x] **Yakın kare ve koni.** Başlangıçta merkez dahil 5×5 kare ile 12 kare uzunluğunda 100° koni kullanılır. Yarıçap 0–8, uzunluk 1–32 ve açı 15–180° arasında değişir. Advanced modunda ışınları sadece duvar keser.
- [x] **Harita katmanı.** Tek gözlemci veya yerel NPC grubu seçilir. Yeşil yakın alanı, mavi görüş alanının geri kalanını, lacivert görünmeyen kareleri belirtir. Hesaplanan alanlar konum, yön, engel ve ayarlar değişene kadar tekrar kullanılır.
- [x] **Görüş dışında oyun devam eder.** Ses, hareket ve yüz ifadesi ayrı değerlendirilir. Geçersiz hedef veya eksik komut beklemeye dönüşür. Geçerli anlatım korunur ve daha önce kabul edilen rota sürebilir. Gerçek API hataları görünür kalır.

## Kişilik ve inisiyatif için ek hedefler

### Karakter davranışı

- [ ] **Kişilik eksenleri.** Dışadönüklük, özgüven, empati, dürtüsellik, dürüstlük, merak, sabır ve konuşkanlık düzenlenebilsin. Karttaki temel değerleri perk, duygu ve geçici etkilerle birleştir. Yalnızca anlamlı eğilimleri sahneye aktar.
- [x] **İç monolog.** İsteğe bağlı kısa bir kurmaca düşünce karakterin özel günlüğünde görünsün. Bunu ayrı bir anlatım alanı olarak üret. Duyma ve ortak hafıza akışına sokma.
- [ ] **İnisiyatif.** Katie bir konu açabilir, Alice oyuna katılabilir veya ikisi de kendi işini sürdürebilir. İlgi, yakınlık, son konuşma ve meşguliyete göre adayları sırala. Herkesin aynı anda oyuncuya dönmesini önle.

### Hedefler

- [ ] **Niyetler.** Uzun vadeli amaç, kısa vadeli hedef, mevcut iş, sıradaki adım ve gizli niyet ayrı tutulsun. Her hedefe öncelik, kaynak ve tamamlanma koşulu ekle. Gizli niyeti yalnızca sahibinin isteğine koy.
- [ ] **Fikir değiştirme.** Alice mutfağa giderken geri çağrılırsa duyduğu anda kararını yeniden değerlendirsin. Yeni bilgi geldiğinde rotayı ilerletmeden önce devam, duraklat, değiştir veya vazgeç kararını işle.

## v0.11.x · Anılar ve karaktere özel bilgiler

### Hafıza

- [ ] **Olay anıları.** Önemli bir tartışma aylar sonra hatırlanırken sıradan selamlar zamanla silikleşsin. Anıya tarih, yer, katılımcılar, önem, duygu ve unutulma süresi ekle. İlgili anıları bağlam bütçesine göre seç.
- [ ] **Bilginin kaynağı.** Görülen, duyulan, söylenti, inanç, sır, söz ve şüphe birbirinden ayrılsın. Her bilgide kaynak olay, aktaran kişi, güven düzeyi ve bilen kişiler bulunsun. Geri alma veya mesaj düzenlemede ilgili kayıtları güncelle.

### Sosyal bilgi akışı

- [ ] **Dedikodu ve sırlar.** Katie, Alice'in kendisine söylediğini uygun bulursa başkasına aktarabilsin. Aktarım zincirini kaydet. Anıyı yalnızca konuşmayı gerçekten duyan kişilere ekle.
- [ ] **Yalan ve yanlış anlama.** İki karakter aynı olay hakkında farklı şeylere inanabilsin. Çelişkileri ayrı iddialar olarak tut. Yeni kanıt geldiğinde güven düzeyini ve kaynağa duyulan güveni güncelle.

## v0.12.0 · Günlük yaşam ve arka plandaki işler

### İhtiyaçlar ve rutinler

- [ ] **İhtiyaçlar.** Açlık, susuzluk, enerji, hijyen, sosyallik, eğlence, tuvalet, konfor, stres ve mahremiyet ayrı ayrı açılıp hızları ayarlanabilsin. Değişimleri oyun saatine bağla ve her ihtiyacı uygun eşya veya eylemlerle eşleştir.
- [ ] **Günlük program.** Karakterler belirli saatlerde yemek yemeye, çalışmaya veya dinlenmeye yönelsin. Zaman aralığı, oda etiketi, uygun nesne ve öncelik tanımla. Daha önemli bir olay bitince yarım kalan işi değerlendir.

### Simülasyon maliyeti

- [ ] **Aktif bölgedeki diğer odalar.** Oyuncu odadan çıkınca kabul edilmiş işler sürebilsin. Rota ve zamanlayıcıları yerel motor ilerletsin. Beklenmedik seçimlerde veya önemli konuşmalarda AI bütçesi kullan. Diğer bölgelerin duraklatılmasını koru.
- [ ] **Takılma önleme.** Dolu sandalye veya kapanan yol karakteri sonsuz bekletmesin. Ulaşılabilir alternatifleri yeniden sırala, belirli sayıda başarısız denemeden sonra hedefi değiştir.

## v0.13.0 · İlişkiler

### İki karakter arasındaki bağ

- [ ] **Yönlü duygular.** Bağlanma, kıskançlık, hayranlık, bağımlılık, rahatlık, merak, kin, sadakat ve şüphe için ayrı değerler ekle. Alice'in Katie'ye bakışıyla Katie'nin Alice'e bakışını bağımsız hesapla. Manuel kilitlenen alanları koru.
- [ ] **İlişki özellikleri.** Ortak sır, eski dostluk, rekabet ve borç gibi özellikler yalnızca ilgili iki kişi arasında çalışsın. Her bağ için sahipler, başlangıç olayı, tek veya çift yön ve bitiş koşulu sakla.
- [ ] **İlişki günlüğü.** Bir güven değişikliğine dokununca sebebi ve kaynak konuşma açılsın. Önceki değer, fark ve olay kimliğini kaydet. Aynı olayı ikinci kez puanlama.

## v0.14.0 · Eşyalar ve odalar

### Envanter

- [ ] **Tekil eşyalar.** Aynı türden iki anahtarın farklı sahipleri olabilsin. Her eşyada kimlik, açıklama, sahip, konum, kondisyon, değer, içerik ve son kullanıcı bilgisi sakla.
- [ ] **Taşıma ve saklama.** Çekmeceyi açma, eşya alma, bırakma, saklama, verme ve hediye etme eylemlerini ekle. Eşyayı işlem başına tek konuma taşı. Kapalı kutu içeriğini görmeyenlerin sahnesine gönderme.
- [ ] **Kullanılabilir eşyalar.** Yiyecek tüketilebilsin, anahtar belirli bir kilidi açsın, günlük okunup yazılabilsin. Eylem gerçekleştiğinde miktarı, erişim iznini ve tanıkların anılarını birlikte güncelle.

### Oda kuralları

- [ ] **Kişisel alan.** Bir odaya sahip, izinli kişiler ve mahremiyet seviyesi atanabilsin. İzinsiz giriş öncesinde kapı çalma, bekleme veya geri dönme seçeneği sun. Kilitli geçişleri rota hesabına kat.
- [ ] **Oda atmosferi.** Işık, sıcaklık, atmosfer ve ses yalıtımı oda etiketinden ayarlanabilsin. Yalıtımı duyma kaybına, sıcaklığı konfora, atmosferi karakterin sahne bilgisine bağla.

## v0.15.0 · Birden fazla adımlı aksiyonlar

### Süre, tepki ve kesintiler

- [ ] **Aşamalı işler.** Yemek hazırlama, pişirme ve servis etme sırayla gerçekleşsin. Her aşamaya gereken eşya, konum, süre ve sonuç ekle. Sonucu aşama bittiğinde uygula.
- [ ] **Karşılık verme.** Bir karakter kabul edebilsin, reddedebilsin, kaçınabilsin, araya girebilsin, karşılık verebilsin, görmezden gelebilsin veya açıklama isteyebilsin. Tepkiyi mesafe ve ilişkinin izin verdiği sonuçlarla eşleştir.
- [ ] **Eş zamanlı işler.** Konuşurken kitap okumak veya yemek karıştırmak mümkün olsun. El, duruş ve dikkat gereksinimlerini karşılaştır. Çakışmada işi duraklat, şartlar düzelince kalan aşamadan sürdür.

## v0.16.0 · Ses, dikkat ve beden dili

### Ses seviyesi

- [ ] **Konuşma şiddeti.** Fısıltı, alçak ses, normal konuşma, yüksek ses, bağırma ve çığlık için başlangıç menzillerini sırasıyla 2, 4, 9, 16, 25 ve 40 kare yap. Advanced duyma hesabında açık alan menzilini duvar, kapı ve oda yalıtımıyla azalt.
- [ ] **Dikkat ve çevresel görüş.** Görünür bir ayrıntıyı fark etme olasılığı yapılan işe göre değişsin. Önce görüş alanını hesapla, sonra isteğe bağlı dikkat kontrolünü olay başına tek kez uygula. Sonucu harita ve hafızada ortak kullan.

### Duruş ve mahremiyet

- [ ] **Baş yönü ve duruş.** Ayakta, otururken, yatarken, diz çökerken, çömelirken, yaslanırken, yürürken ve koşarken farklı hareketler mümkün olsun. Baş yönünü gövdeden ayrı tut. Bakış konisini başa, hareket maliyetini duruşa bağla.
- [ ] **Mahremiyet tepkileri.** Karakterler başkalarının bakışını veya birinin kapıda beklediğini fark edince mesafe koyabilsin. Tepkiyi gerçekten algılanmış olay, oda kuralı ve ilişkiyle sınırla.

## v0.17.0 · Hikâye dalları ve yönetim araçları

### Kayıt ve sohbet

- [ ] **Alternatif yanıtlar.** Bir karakterin mesajını kaydırarak farklı yanıtlar üret. O karakterden önceki tur durumunu sakla. Değişiklikten etkilenen sonraki olayları yeni dalda ilerlet, eski dalı koru.
- [ ] **Kayıt ve kart aktarımı.** Dünyaları, kayıtları ve karakter kartlarını sürümlü JSON olarak içe ve dışa aktar. İçe almadan önce alanları doğrula ve kimlik çakışmasını önizlet. API anahtarlarını dışarı aktarma.
- [ ] **Sohbet araması.** Metin, karakter, oda ve tur araması ile sabitlenmiş satırlar ekle. Sonuca dokununca ilgili olaya git. Gizli anıları ortak günlüğe taşıma.

### İzleme ve yönetmen araçları

- [ ] **Seyirci modu ve hızlı ilerleme.** Oyuncu müdahalesi olmadan sınırlı sayıda tur yürütülsün. Doğrudan hitap, önemli olay, hata, bütçe sınırı veya kullanıcı durdurması anında ilerlemeyi kes.
- [ ] **Yönetmen modu.** İstenilen turda hava değişikliği, kapı sesi veya ziyaretçi planlanabilsin. Olay kuyruğundan dünya durumunu güncelle ve yalnızca etkilenen karakterlere algılarını ilet.

## v0.18.0 · Yaşayan çevre

### Takvim ve hava

- [ ] **Mevsimler ve gün ışığı.** Oyun saatine takvim, mevsimler, gün doğumu ve batımı ekle. Gün ışığını pencere, perde ve panjur durumuyla birlikte hesapla.
- [ ] **Yağış ve gök gürültüsü.** Yağmur açık alanda konuşmayı maskeleyebilsin. Gök gürültüsünü bir ses olayı olarak üret. Islanma ve sıcaklık değişimini dışarıda geçirilen süreye bağla.
- [ ] **Elektrik ve özel odalar.** Elektrik kesildiğinde ilgili lambalar ve cihazlar dursun. Odalara ayrı devre, ısıtma ve ışık kaynağı ata. Oda sahibinin mahremiyet kurallarını koru.

## v1.0.0 · Kararlılık, erişilebilirlik ve maliyet

### Telefon ve masaüstü

- [ ] **Esnek arayüz.** Harita ve sohbet genişliğini sürükleyerek ayarla. Telefonda katlanabilir paneller, büyük dokunma hedefleri ve renk dışında simgeyle de anlaşılabilen harita açıklamaları sun. Düzeni cihaza kaydet.
- [ ] **Performans.** Uzun sohbetlerde yalnızca görünen satırları çiz. Harita katmanlarını değişen karelerde yenile. Geri alma geçmişini sınırlı tut ve uzun kayıtların bellek kullanımını düşük donanımda ölç.
- [ ] **Kayıt güvenilirliği.** Şema yükseltmelerinden önce geri yüklenebilir kopya oluştur. Yarım yazma, çevrimdışı açılış, tur iptali ve dallar arası geçişte önceki kaydın korunmasını doğrula.

### AI bütçesi

- [ ] **Karaktere özel modeller.** Karakter kartında isteğe bağlı bir model profili seçilebilsin. Seçilmezse ortak bağlantıyı kullan. Anahtarları yalnızca cihazdaki bağlantı kaydında tut.
- [x] **Tur başına token sınırı.** İstek adediyle birlikte giriş ve çıkış bütçesi de belirlenebilsin. Önce doğrudan hitap edilen karakteri ve devam eden etkileşimleri sırala. Bütçe bitince bekleyen konuşmaları sakla, kabul edilmiş rutinleri yerel olarak sürdür.
- [ ] **Yayın kontrolü.** Eski kayıt, farklı sağlayıcılar, görüş ve duyma katmanları, hareket, eşya sahipliği ve dalları birlikte kapsayan senaryolar hazırla. Gerçek API kullanımını ayrıca seçilebilir tut.
