# gorunurluk-pano-acik

<p align="center">
  <img src=".github/kapak.gif" alt="Kurgusal bir sitenin tıklama, gösterim, denetim puanı ve günlük seyri" width="100%">
</p>

[English](README.md)

**Sitelerinin aramadaki ve yapay zekâ botlarındaki durumunu gösteren, düzeltmeleri aynı sayfadan onaylatan pano.**

İki sitem var ve bu hafta neyin değiştiğini, sırada neyi düzelteceğimi tek sayfada görmek istedim. Buradaki siteler ve sayılar kurgusal.

```bash
git clone https://github.com/FlyerFukas/gorunurluk-pano-acik.git
cd gorunurluk-pano-acik
python -m http.server 8000     # http://localhost:8000
```

Kurulacak paket yok. Kendi verini kullanmak için `veri.json` dosyasını aynı biçimde doldur, `pano.js` içindeki site adlarını değiştir. Veriyi Search Console ve Cloudflare'den toplayan betik bu depoda yer almıyor.

"Yayınla" düğmesi GitHub'daki değişikliği birleştirir, yani canlı siteyi değiştirebilir. Bu yüzden pano parolayla açılır (`PANO_PAROLA`), parola tanımlı değilse kapalı kalır.

## Lisans

Kişisel kullanım, araştırma ve eğitim ücretsiz ([PolyForm Noncommercial 1.0.0](LICENSE)). Ticari kullanım için [COMMERCIAL.md](COMMERCIAL.md).
