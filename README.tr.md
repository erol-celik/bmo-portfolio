<div align="center">

# Erol Çelik · Portfolyo

**Her projenin bir kaset olduğu, elle çizilmiş, sıcak ve retro bir oda.**

[**▶ Odaya gir**](https://erol-celik.github.io/bmo-portfolio/) · [English](README.md)

<img src="docs/images/room.png" alt="Oda: mantar pano, şifonyer üstünde bir TV, radyo, küçük bir konsol karakteri ve halıda bir kaset yığını" width="860">

</div>

## Nedir?

Kartlardan oluşan bir sayfa yerine küçük, etkileşimli bir sahne olarak kurduğum portfolyom.
Halıdan bir kaset seçince bir hologram tek cümlelik özetini gösteriyor. **PLAY**'e basınca küçük
konsol karakteri ayağa kalkıyor, kaseti yuvasına takıyor ve kamera TV'ye yaklaşıyor. Projenin
tamamı orada oynuyor: ne yaptığı, nasıl yaptığım, kullandığım teknolojiler, rolüm ve linkler.
Duvardaki mantar panoda fotoğrafım, hakkımda notu, iletişim bilgileri
ve CV'lerim (akademik ve genel, iki dilde) asılı. TV'nin altındaki dolabın iki çekmecesi var: birinde
sertifikalarım, diğerinde staj defterim duruyor.

| Kaset seç | TV'de izle | Telefonda |
|---|---|---|
| <img src="docs/images/hologram.png" alt="Bir kasetin hologram önizlemesi" width="280"> | <img src="docs/images/tv.png" alt="CRT ekranda bir proje" width="280"> | <img src="docs/images/phone.png" alt="Aynı oda dikey düzende" width="120"> |

- **İki dil.** Türkçe ve İngilizce; tarayıcıya göre seçiliyor, duvardaki düğmeden değişiyor.
- **Çekmeceler.** Bir dosyada sertifikalar; sekmeli, fotoğraflı ve ilgili kasetlere bağlantılı, dikişli bir staj defteri.
- **Kaset kutusu.** Halıya en çok on iki kaset sığıyor; gerisi radyonun altındaki kutuda duruyor ve oradan oynatılıyor.
- **Oynanabilir kaset.** PortGame kaseti masaüstünde oyunun kendisini TV'nin içinde çalıştırıyor.
- **Telefon düzeni.** Aynı oda dikey düzende; telefonun geri tuşu bir katman geri gidiyor.
- **Varsayılan olarak sessiz.** Odanın sesleri Web Audio ile üretiliyor ve radyoda "evet" demeden hiçbiri çalmıyor.
- **Erişilebilir.** Klavye ve ekran okuyucuyla kullanılabiliyor, "hareketi azalt" ayarına uyuyor.

## Nasıl yapıldı?

| | |
|---|---|
| Site | [Astro](https://astro.build) statik site, TypeScript, GitHub Pages'te yayında |
| Çizim | Elle yazılmış satır içi SVG: tek sahne, iki düzen (yatay ve dikey) |
| Hareket | Yalnızca transform ve opacity oynatan GSAP zaman çizelgeleri; tarayıcı geçmişi ve `?tape=` linkleriyle çalışan küçük bir sahne durum makinesi |
| İçerik | Her kaset, sertifika ve defter sayfası için tek bir JSON dosyası, Zod şemalarıyla denetleniyor; eksik bir çeviri build'i durduruyor |
| Ses | Web Audio sentezi; yalnız gömülü oyun ses dosyası kullanıyor |
| Testler | Vitest (şema, durum makinesi, yerleşim, içerik kuralları) ve masaüstü ile telefon profilinde Playwright |
| CI | GitHub Actions: her push'ta testler, tip denetimi, build ve tarayıcı testleri, ardından yayın |

```
src/content/cassettes/<slug>.json   bir kaset = bir dosya (TR + EN metin, teknolojiler, linkler, medya)
src/content/profile/profile.json    mantar panodaki kâğıtlar
src/components/scene/               SVG ile çizilmiş oda
src/scripts/                        durum makinesi, animasyonlar, ses
tests/                              birim ve uçtan uca testler
```

## Yerelde çalıştırma

Node.js 22.23.4 ya da daha yenisi gerekir.

```bash
git clone https://github.com/erol-celik/bmo-portfolio.git
cd bmo-portfolio
npm ci
npm run dev        # http://localhost:4321/bmo-portfolio/
npm test           # birim testleri
npm run test:e2e   # build + tarayıcı testleri (ilk sefer: npx playwright install chromium)
```

## Proje eklemek

Yeni bir proje, `src/content/cassettes/` altına eklenen yeni bir JSON dosyası demek. Oda istenen
sayıda kaseti kendisi diziyor; sahne koduna dokunmak gerekmiyor. Alanlar
[`src/content/schema.ts`](src/content/schema.ts) dosyasında tanımlı; içerik kurallarını
`tests/unit/content-rules.test.ts` denetliyor.

## Notlar

Hayran yapımıdır, Cartoon Network ile bağlantısı yoktur. Bu repodaki bütün çizimler ve sesler özgündür.

`public/games/portgame/` içindeki oyun dışında kod MIT lisanslıdır. Oyun, proje metinleri ve CV Erol Çelik'e aittir; tüm hakları saklıdır.
