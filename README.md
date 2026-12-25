# vTavern · Köz Hanı

Gri arayüzlü, sıra tabanlı bir rol yapma oyunu. Köz Hanı'nda Alice ve Katie kayıp bir zarı ararken söze katılabilir, hanı yeniden düzenleyebilir veya hiçbir şey söylemeden bir tur bekleyebilirsin. İlk oynanabilir sürüm, masaüstünde ve telefonda yerel tarayıcıda çalışır.

## Termux

İlk kurulum için Termux'ta aşağıdaki komutları çalıştır.

```sh
pkg install git nodejs-lts
cd ~
git clone --depth 1 https://github.com/ChefVisper/vtavern.git
cd ~/vtavern
node server.mjs
```

Repo zaten kuruluysa eski sunucuyu Ctrl+C ile durdur ve güncelle.

```sh
cd ~/vtavern
git pull --ff-only origin main
node server.mjs
```

Aynı cihazda [oyunu aç](http://127.0.0.1:5173/). Sunucu çalışırken Termux açık kalsın. Bilgisayarda Node.js 22+ ve Git ile aynı adımları izleyebilirsin. Oynamak için npm kurulumu veya derleme gerekmez.

[Önceki oyun ve yazı editörü](http://127.0.0.1:5173/classic) korunuyor. Eski kayıtlar için önceki tarayıcıyı, adresi ve portu kullan. Daha önce localhost kullandıysan [bu adresi aç](http://localhost:5173/classic). [Önceki sürümün belgeleri](CLASSIC.md) ayrı tutuluyor.

## İlk on tur

1. Konuşma kutusuna “Alice, gel de sana sarılayım” yaz. Birbirinize ulaşabiliyorsanız Alice bitişik kareye yürür. Çapraz temas sayılmaz.
2. Bir karaktere dokun ve **Konuş** ile muhatabını seç. “Biraz uzaklaş”, “Masaya oturup yemek yiyelim” veya “Hadi dışarı çıkalım” de. Birden fazla tur süren planı izlemek için turu bitir.
3. **Turu bitir** ile diğerlerinin konuşmalarını dinle. İsim belirtmeden konuşursan yerel mod en yakın duyabilen kişiyi seçer. Konuşmalar en fazla dokuz kareye ulaşır. Duvarlar ve kapalı kapılar algıyı engeller.
4. Boş kareye tıkla veya WASD ve ok tuşlarıyla hareket et. Sandalyeye dokununca oturursun. Komşu kapıya dokunarak açabilir, kapatabilir veya geçebilirsin. Hareket, mesaj ve bekleme bir tur ilerletir. Boşluk tuşu bekler.
5. Bir adım veya kapı açma bir aksiyon puanı (AP) kullanır. Normalde altı AP vardır. Uzun bir yolculuğu **Devam et** ile sürdür. Yeni bir hedef veya mesaj rotayı değiştirir.
6. Tur sayacına dokun. Portreleri sürükleyerek ya da oklarla döngüsel sırayı değiştir. Tur, sıra tekrar sana geldiğinde biter.
7. Haritayı sürükle, yakınlaştır ve mini haritaya dokun. Çamlık, Köz Hanı ve Pazar Yeri arasında hızlı seyahat et. Batı ve doğu uçlarından yürüyerek de geçiş yapılır. Her bölge 64 × 64 karedir. Diğer bölgelerde simülasyon ve etki sayaçları durur. Ayarlardan komşu arazileri soluk olarak gösterebilirsin.
8. **İnşa** menüsünden zemin veya nesne seç ve kareye dokun. Silgi üstteki nesneyi kaldırır. İnşadan çıkmadan son 80 işlemi geri alabilirsin. Karakterlerin bulunduğu karelere yapı koyulamaz. Duvarlarla bir bölümü tamamen kapatırsan silgiyi kullan.
9. **Katalog** menüsünde perk, durum etkisi ve kıyafet oluştur veya düzenle. Perklere I–V açıklamaları ekleyebilirsin. Değişiklikler o kaydı kullanan tüm karakterlere yansır.
10. Karakter kartında özellik ekle, kalan turu düzenle veya kıyafet değiştir. **Active** benimsenen, **Hidden** fark edilmeyen, **Resisted** karşı konulan özelliktir. Her karakterin tek yönlü ilişkileri ve tanık olduğu son 32 olayı içeren hafızası vardır.

## Yerel davranış ve isteğe bağlı model

Yerel mod sınırlı Türkçe ve İngilizce komut kalıplarını, hazır diyalogları ve basit hareket kurallarını kullanır. Özel perk açıklamalarını serbest biçimde yorumlamak için bir dil modeli gerekir. **Ayarlar** bölümünde OpenAI uyumlu bir sohbet API'sinin taban adresini, model adını ve gerekiyorsa anahtarını girip AI'ı etkinleştir. Uygulama adrese `/chat/completions` ekler. Sunucu tarayıcıdan gelen isteklere izin vermelidir. Anahtar bu sekmenin oturum deposunda kalır. Sunucuyu değiştirirken önce eski anahtarı kaldır.

- Seçilen sağlayıcıya karakter kartı, yakın çevre, gözlemlenebilen kişiler ve kişisel geçmişten en fazla 12 olay gönderilir. Ham metnin dahil edilmesini karttan kapatabilirsin. Geçmişte işlenmiş anılar ve eklenmiş özellikler silinmez.
- Varsayılan bütçe tur başına bir istektir. Doğrudan konuştuğun karakter öncelik alır. Diğerleri sıra ile seçilir veya yerel davranır. Bir istek zaman aşımına uğrarsa ya da cevap geçersizse tur yerel olarak sürer. **Durdur** henüz kayda geçmemiş turu iptal eder.
- Model yalnızca kendi karakteri için niyet, hedef, kısa replik, ruh hâli ve duruma göre yeni bir etki önerir. Konum, çarpışma, hareket, eylem şartları ve süreler oyun motorunda çözülür.
- Varsayılan etki kontrolü üç yerel turda birdir. Sıfır otomatik eklemeyi kapatır. Hareket yorgunluğu yerel olarak kontrol edilir. Modelin etki önerisi yalnızca o tur model tarafından yönetilen NPC için alınır. Mevcut süreler her tur azalır.
- Karttaki dişli boş alanları doldurur. Yerel modda sınırlı sözcük ve sayı eşleştirmesi yapılır. AI açıksa dişliye her dokunuş tur bütçesinden bağımsız ek bir istek yapabilir. Kilit otomatik düzenlemeyi engeller. API kullanımı ücretli olabilir.

## Kayıt ve geliştirme

Yeni oyun tek bir tarayıcı kaydı kullanır. Otomatik kayıt `localStorage` içindeki `vtavern:hearth:1` anahtarındadır. Tarayıcı verilerini temizlemek veya yeni oyunu onaylamak bu kaydı kaldırır. Cihazlar arasında senkronizasyon yoktur.

Yeni uygulamanın kaynağı `game/` altındadır. Sunucu yalnızca 127.0.0.1 üzerinde oyun dosyalarını ve eski sürümün derlenmiş paketini sunar. Yeni oyunu geliştirmek için `node server.mjs` çalıştır ve değişiklikten sonra sayfayı yenile. Vite ve eski `npm run dev` komutu önceki editör içindir.

```sh
node --test checks/hearth.mjs
# İsteğe bağlı tarayıcı testleri
npm ci
npx playwright install chromium
node checks/browser.mjs
```

Tarayıcı testi geçici olarak 5174 portunu kullanır. Kurulu Chromium için CHROMIUM_PATH ayarlanabilir. Model testleri taklit edilmiş yanıt kullanır, gerçek sağlayıcıya istek göndermez. Piksel çizimleri çalışma anında oluşturulur. [Lucide lisansı](game/LICENSE-lucide.txt) ve [diğer bildirimler](THIRD_PARTY_NOTICES.txt).
