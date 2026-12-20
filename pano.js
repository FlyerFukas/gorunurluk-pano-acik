/* Görünürlük panosu: veri.json'u okur, seçili sitenin özetini çizer. Dış kütüphane yok. */
(() => {
  const ad = { demoa: 'demo-a.example', demob: 'demo-b.example' };
  const kat = {
    core: 'Temel', technical: 'Teknik', perf: 'Hız', links: 'Bağlantılar', images: 'Görseller', security: 'Güvenlik',
    crawl: 'Taranabilirlik', schema: 'Yapısal veri', a11y: 'Erişilebilirlik', content: 'İçerik', social: 'Sosyal',
    eeat: 'Uzmanlık ve güven (E-E-A-T)', url: 'Adres', mobile: 'Mobil', i18n: 'Çok dil', legal: 'Yasal', js: 'JavaScript',
    redirect: 'Yönlendirme', htmlval: 'HTML', geo: 'Yapay zekâ aramasına hazırlık (GEO)',
  };
  let veri = null;
  let site = location.hash.replace('#', '') in ad ? location.hash.replace('#', '') : 'demoa';
  const sayi = (n) => (n == null ? '–' : Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 1 }));
  const kacis = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function gbAdresi(baslik, govde) {
    const u = new URL(`https://github.com/${veri.depo}/issues/new`);
    u.searchParams.set('title', baslik.slice(0, 200));
    u.searchParams.set('body', govde.slice(0, 3000));
    u.searchParams.set('labels', 'geri-bildirim');
    return u.toString();
  }
  const gb = (baslik, govde) => `<a class="gb" href="${kacis(gbAdresi(baslik, govde))}" target="_blank" rel="noopener">Geri bildirim ↗</a>`;

  function degisim(simdi, once) {
    if (!once) return '<span class="soluk degisim">önceki dönem yok</span>';
    const y = ((simdi - once) / once) * 100;
    return `<span class="degisim ${y >= 0 ? 'artis' : 'azalis'}">${y >= 0 ? '+' : ''}${sayi(y)}% (önceki 28 gün: ${sayi(once)})</span>`;
  }

  function grafik(seri) {
    if (!seri || seri.length < 2) return '<p class="bos">Seri için yeterli gün yok.</p>';
    const G = 900, Y = 220, p = 30;
    const maxG = Math.max(1, ...seri.map((s) => s.gosterim)), maxT = Math.max(1, ...seri.map((s) => s.tiklama));
    const x = (i) => p + (i * (G - 2 * p)) / (seri.length - 1);
    const yol = (k, m) => seri.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${(Y - p - (s[k] / m) * (Y - 2 * p)).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${G} ${Y}" role="img" aria-label="Günlük gösterim ve tıklama">
      <path d="${yol('gosterim', maxG)}" fill="none" stroke="#9db7e0" stroke-width="2"/>
      <path d="${yol('tiklama', maxT)}" fill="none" stroke="#1f5fbf" stroke-width="2.5"/>
      <text x="${p}" y="16" font-size="12" fill="#5d6778">Açık mavi: gösterim (en çok ${sayi(maxG)}) · Koyu mavi: tıklama (en çok ${sayi(maxT)})</text>
      <text x="${p}" y="${Y - 8}" font-size="11" fill="#5d6778">${seri[0].tarih}</text>
      <text x="${G - p}" y="${Y - 8}" font-size="11" fill="#5d6778" text-anchor="end">${seri[seri.length - 1].tarih}</text>
    </svg>`;
  }

  function tablo(satirlar, sutunlar, satirGb) {
    if (!satirlar || !satirlar.length) return '<p class="bos">Veri yok.</p>';
    const bas = sutunlar.map(([, b, s]) => `<th class="${s ? 'sag' : ''}">${b}</th>`).join('') + (satirGb ? '<th></th>' : '');
    const govde = satirlar.map((r) => '<tr>' + sutunlar.map(([k, , s]) => `<td class="${s ? 'sag' : ''}">${s ? sayi(r[k]) : kacis(r[k])}</td>`).join('') + (satirGb ? `<td>${satirGb(r)}</td>` : '') + '</tr>').join('');
    return `<table><thead><tr>${bas}</tr></thead><tbody>${govde}</tbody></table>`;
  }

  const oneriTur = {
    sorgu_kumesi: 'Sorgu kümesi bu sayfaya bağlı',
    ic_baglanti: 'İç bağlantı güçlendirilmeli',
    birlikte_yukselen: 'Birlikte yükselen sayfalar',
    taraniyor_gorunmuyor: 'Google tarıyor, aramada görünmüyor',
    seo_hata: 'Teknik SEO hatası',
    geo_hazirlik: 'Yapay zekâ aramasına hazırlık',
    yz_ilgi: 'Yapay zekâ botu ilgisi',
    yz_dil_boslugu: 'Dil boşluğu: yapay zekâ botları bu dile bakmıyor',
    yz_yonlendirme: 'Yapay zekâ asistanından gelen ziyaret',
  };
  const anlamNotu = (a) => (a === true ? '<span class="anlam evet">istatistik olarak anlamlı (p &lt; 0,05)</span>'
    : a === false ? '<span class="anlam hayir">anlamlı değil</span>' : '<span class="anlam sayim">ham sayım, test gerekmez</span>');

  function oneriBolumu() {
    const o = veri.oneriler;
    if (!o) return '<section class="kart"><h2>Öneriler</h2><p class="bos">Öneri verisi henüz üretilmedi.</p></section>';
    if (o.hata) return `<section class="kart"><h2>Öneriler</h2><p class="bos">Bu çalışmada öneri üretilemedi: ${kacis(o.hata)}</p></section>`;
    const kartlar = (o.kartlar || []).filter((x) => x.site === site || x.site === 'ikisi' || (x.siteler || []).includes(site));
    const gruplar = Object.keys(oneriTur).map((t) => {
      const ks = kartlar.filter((x) => x.tur === t);
      const ic = ks.length ? ks.map((x) => `<article class="oneri">
          <h4>${kacis(x.baslik)}</h4>
          <p>${kacis(x.metin)}</p>
          ${x.eylem ? `<p class="eylem">Ne yapılmalı: ${kacis(x.eylem)}</p>` : ''}
          <ul class="soluk">${(x.kanit || []).map((k) => `<li>${kacis(k)}</li>`).join('')}</ul>
          <p class="soluk">${anlamNotu(x.anlamli)} · ${gb(`[${ad[site]}] Öneri: ${x.baslik}`, `Site: ${ad[site]}\nÖneri: ${x.baslik}\n${x.metin}\n\nNotum / kararım:\n`)}</p>
        </article>`).join('') : '<p class="bos">Bu türde kanıtı eşiği geçen öneri yok.</p>';
      return `<h3>${oneriTur[t]} (${ks.length})</h3>${ic}`;
    }).join('');
    const eg = ((o.egilim || {})[site] || []).map((e) => ({ ...e, sayfa: String(e.sayfa).replace(/^https?:\/\/[^/]+/, ''), tau: Number(e.tau).toFixed(3).replace('.', ','), p: Number(e.p).toFixed(4).replace('.', ','), anlam: e.anlamli ? 'anlamlı artış' : 'anlamlı eğilim yok' }));
    return `<section class="kart oneriler"><h2>Öneriler</h2>
      <p class="soluk">Son ${o.gun} günün arama ve tarama verisinden kendi kendine öğrenen sistemin önerileri (${sayi(o.kayit)} kayıt). Sistem yalnız aday önerir;
      her kart ham veriyle yeniden sayılır, kanıtı yetersiz aday gösterilmez. Üretim: ${new Date(o.uretim).toLocaleString('tr-TR')}.</p>
      ${gruplar}
      <h3>Sayfa eğilimleri (Mann-Kendall, günlük gösterim; p Holm düzeltmeli)</h3>
      ${tablo(eg, [['sayfa', 'Sayfa'], ['tau', 'τ'], ['p', 'p'], ['gun', 'Gün', 1], ['anlam', 'Sonuç']])}
    </section>`;
  }

  const dzAd = { baslik_aciklama: 'başlık ve açıklama', icerik_ve_baglanti: 'içerik ve bağlantı', ic_baglanti_ekle: 'iç bağlantı ekle',
    hreflang_kanonik: 'hreflang / kanonik', dizin_karari: 'dizine alma kararı', seo_duzelt: 'teknik SEO düzeltmesi', geo_duzelt: 'yapay zekâ hazırlığı düzeltmesi', yz_icerik: 'içerik düzeltmesi' };
  const turAd = oneriTur;
  const yuzde = (x) => (x == null ? '–' : (100 * x).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + '%');

  // Onay akışı: durum GitHub'dan /api/durum ile okunur, düğmeler /api/onay'a yazar (Vercel işlevi, jeton orada).
  let durum = { hazir: false, kapali: false, isler: {}, ileti: '' };
  let tumu = false;
  async function durumYenile() {
    try {
      const r = await fetch('api/durum', { cache: 'no-store' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { durum = { hazir: false, kapali: true, isler: {}, ileti: j.hata || 'Onay bağlantısı şu an yok.' }; return; }
      durum = { hazir: true, kapali: false, isler: Object.fromEntries((j.isler || []).map((i) => [i.id, i])), ileti: '' };
    } catch (e) { durum = { hazir: false, kapali: true, isler: {}, ileti: 'Onay bağlantısına ulaşılamadı.' }; }
  }
  async function eylemYap(govde) {
    const r = await fetch('api/onay', { method: 'POST', headers: { 'content-type': 'application/json', 'x-pano': '1' }, body: JSON.stringify(govde) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.hata || `Hata (HTTP ${r.status})`);
    return j;
  }
  const asamaAd = { onaylandi: 'Onaylandı: düzeltme hazırlanıyor', onizleme: 'Önizleme hazır: yayına alma onayı bekliyor', revize: 'Revize isteniyor: yeni önizleme hazırlanıyor',
    yayinda: 'Yayında', ret: 'Reddedildi: 4 hafta aynı kanıtla önerilmez', kapandi: 'Kapandı' };
  const asamaSira = { onizleme: 0, revize: 1, onaylandi: 2, bekliyor: 3, yayinda: 4, ret: 5, kapandi: 6 };

  function onayAlani(i, d) {
    const id = kacis(i.is_kimligi);
    if (!d) {
      if (!durum.hazir) return durum.kapali ? `<p class="soluk">Onay düğmeleri kapalı: ${kacis(durum.ileti)}</p>` : '';
      return `<div class="dugmeler"><button type="button" data-eylem="onay" data-id="${id}">Onayla, düzeltme hazırlansın</button>
        <button type="button" class="ikincil" data-eylem="ret" data-id="${id}">Reddet</button></div>
        <p class="soluk">Onay ilk adımdır: düzeltme yalnız hazırlanır, siteler değişmez. Önizlemeyi sen ayrıca onaylarsın.</p>`;
    }
    const ust = `<p class="durum-etiket">${kacis(asamaAd[d.asama] || d.asama)}${d.issue ? ` · <a href="${kacis(d.issue.url)}" target="_blank" rel="noopener">kayıt #${d.issue.no} ↗</a>` : ''}${d.pr ? ` · <a href="${kacis(d.pr.url)}" target="_blank" rel="noopener">PR #${d.pr.no} ↗</a>` : ''}</p>`;
    if (d.asama === 'onizleme' && d.pr) {
      return `${ust}
        <div class="onizleme"><p><strong>Önizleme:</strong> değişen dosyalar ve iki sitedeki sayfa metni.
          <a href="${kacis(d.pr.dosyalar_url)}" target="_blank" rel="noopener">Dosya farkı ↗</a></p>
          ${d.pr.onizleme ? `<pre class="degisen">${kacis(d.pr.onizleme)}</pre>` : '<p class="soluk">PR açıklamasında sayfa metni özeti yok; dosya farkına bak.</p>'}</div>
        <div class="dugmeler"><button type="button" class="tehlike" data-eylem="yayinla" data-pr="${d.pr.no}" data-id="${id}">Yayına al</button>
          <span class="uyari-satir">Yayına al, PR'ı birleştirir: değişiklik iki sitede canlıya çıkar.</span></div>
        <div class="revize"><label>Revize notu <textarea rows="2" data-not="${id}" placeholder="Ne değişsin?"></textarea></label>
          <button type="button" class="ikincil" data-eylem="revize" data-pr="${d.pr.no}" data-id="${id}">Revize iste</button></div>`;
    }
    if (d.asama === 'yayinda') return `${ust}<p class="soluk">Birleşme: ${kacis(String(d.pr.birlesme || '').slice(0, 10))}. Etkisi aşağıda "İşe yaradı mı?" bölümünde ölçülür.</p>`;
    return ust;
  }

  function haftalikBolumu() {
    const h = veri.haftalik;
    if (!h) return '<section class="kart"><h2>Bu haftanın düzeltme işleri</h2><p class="bos">Henüz haftalık paket yok. Öneriler her gün toplanır, hafta başında iş paketi çıkar.</p></section>';
    if (h.hata) return `<section class="kart"><h2>Bu haftanın düzeltme işleri</h2><p class="bos">Paket okunamadı: ${kacis(h.hata)}</p></section>`;
    const liste = (h.isler || []).map((i) => ({ i, d: durum.isler[i.is_kimligi] }))
      .sort((x, y) => (asamaSira[x.d ? x.d.asama : 'bekliyor'] ?? 9) - (asamaSira[y.d ? y.d.asama : 'bekliyor'] ?? 9));
    const goster = tumu ? liste : liste.filter((x, n) => n < 8 || x.d);
    const gizli = liste.length - goster.length;
    const isler = goster.map(({ i, d }) => `<article class="oneri" data-is="${kacis(i.is_kimligi)}">
        <h4>${kacis(i.is_kimligi)} · ${kacis(oneriTur[i.tur] || turAd[i.tur] || i.tur)} · ${kacis(dzAd[i.duzeltme_turu] || i.duzeltme_turu)}</h4>
        <p>${kacis(i.baslik)}</p>
        <p class="eylem">Ne yapılmalı: ${kacis(i.oneri)}</p>
        <p class="soluk">${(i.sayfalar || []).map((x) => `${{ duzeltilecek: 'Sayfa', hedef: 'hedef', karsilik: 'öteki sitedeki karşılığı' }[x.rol] || x.rol}: ${kacis(x.url)}`).join(' · ')} · ${i.kanit.gun_sayisi} gündür öneride${i.kanit.buyume ? `, büyüme ${sayi(i.kanit.buyume)}` : ''}</p>
        ${onayAlani(i, d)}
        <p class="ileti" role="status" data-ileti="${kacis(i.is_kimligi)}"></p>
      </article>`).join('') || '<p class="bos">Bu hafta eşiği geçen iş yok.</p>';
    const dah = gizli > 0 ? `<p><button type="button" class="ikincil" data-eylem="tumu">Kalan ${gizli} işi de göster</button></p>` : '';
    const kapali = durum.kapali ? `<p class="uyari-satir">${kacis(durum.ileti)} Kararlar yine de GitHub'daki etiketlerle verilebilir.</p>` : '';
    return `<section class="kart oneriler"><h2>Bu haftanın düzeltme işleri (${kacis(h.hafta)})</h2>
      <p class="soluk">${kacis(h.donem.bas)} - ${kacis(h.donem.bit)} önerilerinden ${h.aday_sayisi} aday; tekrar eden ve büyüyen önce. Her iş iki sitede karşılığıyla ele alınır. Onayladığın her iş ayrı bir değişikliktir: ayrı kayıt, ayrı PR, ayrı ölçüm.
        <button type="button" class="ikincil" data-eylem="yenile">Durumu yenile</button></p>
      ${kapali}${isler}${dah}</section>`;
  }

  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-eylem]');
    if (!b) return;
    const eylem = b.dataset.eylem;
    if (eylem === 'tumu') { tumu = true; return ciz(); }
    if (eylem === 'yenile') { await durumYenile(); return ciz(); }
    const id = b.dataset.id;
    const kutu = document.querySelector(`[data-ileti="${id}"]`);
    const govde = { eylem };
    if (b.dataset.pr) govde.pr = Number(b.dataset.pr);
    if (eylem === 'onay' || eylem === 'ret') govde.is_kimligi = id;
    if (eylem === 'revize') {
      govde.not = (document.querySelector(`[data-not="${id}"]`) || {}).value || '';
      if (!govde.not.trim()) { if (kutu) kutu.textContent = 'Revize için ne değişeceğini yaz.'; return; }
    }
    if (eylem === 'yayinla' && !window.confirm('Bu PR birleştirilecek ve değişiklik iki sitede canlıya çıkacak. Devam edilsin mi?')) return;
    if (eylem === 'ret' && !window.confirm('Bu öneri reddedilecek ve aynı kanıtla 4 hafta tekrar önerilmeyecek. Devam edilsin mi?')) return;
    if (eylem === 'geri_al' && !window.confirm('Bu değişikliği geri alma isteği açılacak (geri alma PR\'ını yine sen onaylarsın). Devam edilsin mi?')) return;
    b.disabled = true;
    if (kutu) kutu.textContent = 'Gönderiliyor...';
    try {
      await eylemYap(govde);
      await durumYenile();
      ciz();
    } catch (err) {
      b.disabled = false;
      const k2 = document.querySelector(`[data-ileti="${id}"]`);
      if (k2) k2.textContent = err.message;
    }
  });

  const dilAd = { tr: 'Türkçe', en: 'İngilizce', fr: 'Fransızca', es: 'İspanyolca' };
  function yzBolumu() {
    const z = veri.yz;
    if (!z) return '';
    if (z.hata) return `<section class="kart"><h2>Yapay zekâ görünürlüğü</h2><p class="bos">Üretilemedi: ${kacis(z.hata)}</p></section>`;
    const bot = (z.bot || {})[site] || {};
    const satir = Object.keys(bot).map((d) => ({ dil: dilAd[d] || d, yz_arama: bot[d].yz_arama, yz_egitim: bot[d].yz_egitim, arama_motoru: bot[d].arama_motoru,
      ilk: (bot[d].ilk || []).slice(0, 3).map((x) => `${x[0]} (${x[1]})`).join(', ') }));
    const y = z.yonlendirme || {};
    const kaynak = Object.entries(y.kaynak || {}).map(([k, n]) => `${kacis(k)}: ${sayi(n)}`).join(', ');
    const a = z.alinti;
    return `<section class="kart"><h2>Yapay zekâ görünürlüğü</h2>
      <h3>Bot istekleri, dil kırılımlı (Cloudflare ham istekleri)</h3>
      ${satir.length ? tablo(satir, [['dil', 'Dil'], ['yz_arama', 'YZ arama botu', 1], ['yz_egitim', 'YZ eğitim botu', 1], ['arama_motoru', 'Arama motoru', 1], ['ilk', 'En çok bakılan sayfalar']]) : '<p class="bos">Bu site için bot verisi yok.</p>'}
      <h3>Asistandan gelen ziyaret (sitenin kendi sayacı)</h3>
      <p>${y.gun ? `Son ${sayi(y.gun)} günde ${sayi(y.toplam)} giriş${kaynak ? ': ' + kaynak : ''}.` : 'Sayaç verisi henüz yok.'}</p>
      <h3>Alıntı testi</h3>
      <p class="soluk">${a ? 'Şu an elle yapılıyor; otomasyon ücretli API gerektiriyor.' : 'Henüz tanımlı değil.'}</p>
    </section>`;
  }

  function etkiBolumu() {
    const e = veri.etki;
    if (!e) return '';
    if (e.hata) return `<section class="kart"><h2>İşe yaradı mı?</h2><p class="bos">Ölçüm yapılamadı: ${kacis(e.hata)}</p></section>`;
    const ol = (e.olcumler || []).filter((o) => o.site === site);
    if (!ol.length) return `<section class="kart"><h2>İşe yaradı mı?</h2><p class="bos">Bu sitede yayına alınmış ölçülecek düzeltme yok. Düzeltme birleşince 14 ve 28 gün sonra burada önce/sonra sonucu çıkar.</p></section>`;
    const sinif = { 'işe yaradı': 'evet', 'kötüleşti': 'hayir' };
    const ic = ol.map((o) => {
      const u = o.ufuklar.map((x) => x.durum !== 'hazır' ? `<li>${x.gun}. gün: veri bekleniyor (${kacis(x.hazir_tarih)})</li>`
        : `<li>${x.gun}. gün: tıklama oranı ${yuzde(x.once.to)} → ${yuzde(x.sonra.to)}${x.to_test ? ` (Holm p = ${String(x.to_test.p).replace('.', ',')})` : ''},
           sıra ${sayi(x.once.sira)} → ${sayi(x.sonra.sira)}${x.sira_test ? ` (Holm p = ${String(x.sira_test.p).replace('.', ',')})` : ''},
           gösterim ${sayi(x.once.gosterim)} → ${sayi(x.sonra.gosterim)} · <strong>${kacis(x.karar)}</strong></li>`).join('');
      return `<article class="oneri">
        <h4>${kacis(o.yol)} · yayın ${kacis(o.yayin)}${o.pr ? ` · PR #${o.pr}` : ''} · <span class="anlam ${sinif[o.karar] || 'sayim'}">${kacis(o.karar)}</span></h4>
        <ul class="soluk">${u}</ul>
        ${o.ayristirilamaz_not ? `<p class="uyari-satir">${kacis(o.ayristirilamaz_not)}</p>` : ''}
        ${o.geri_al ? `<p class="eylem">Geri alma önerisi: değişiklik anlamlı biçimde kötüleştirdi. Geri almayı ya da düzeltmeyi gözden geçirmeyi düşün.</p>
          ${o.pr && durum.hazir ? `<div class="dugmeler"><button type="button" class="tehlike" data-eylem="geri_al" data-pr="${o.pr}" data-id="geri-${o.pr}">Geri alma isteği aç</button></div><p class="ileti" role="status" data-ileti="geri-${o.pr}"></p>` : ''}` : ''}
      </article>`;
    }).join('');
    return `<section class="kart oneriler"><h2>İşe yaradı mı?</h2><p class="soluk">${kacis(e.yontem)}</p>${ic}</section>`;
  }

  function ciz() {
    document.querySelectorAll('.sekmeler button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.site === site)));
    const s = veri.siteler[site] || {};
    const k = [];
    k.push(`<section class="izgara">
      <div class="kart"><h2>Tıklama (son 28 gün)</h2><div class="sayi">${sayi(s.son28?.tiklama)}</div>${degisim(s.son28?.tiklama, s.onceki28?.tiklama)}</div>
      <div class="kart"><h2>Gösterim (son 28 gün)</h2><div class="sayi">${sayi(s.son28?.gosterim)}</div>${degisim(s.son28?.gosterim, s.onceki28?.gosterim)}</div>
      <div class="kart"><h2>SEO denetim puanı</h2><div class="sayi">${s.seo ? sayi(s.seo.genel) + '/100' : '–'}</div><span class="soluk degisim">${s.seo ? `${s.seo.gun}, ${s.seo.sayfa} sayfa` : 'henüz denetim yok'}</span></div>
      <div class="kart"><h2>Yapay zekâ aramasına hazırlık</h2><div class="sayi">${s.seo ? sayi((s.seo.kategoriler.find((c) => c.kategori === 'geo') || {}).puan) + '/100' : '–'}</div><span class="soluk degisim">SEOmator GEO kategorisi</span></div>
    </section>`);
    k.push(`<section class="kart"><h2>Günlük seyir (90 gün)</h2>${grafik(s.seri)}</section>`);
    k.push(`<section class="kart"><h2>Fırsatlar: 3. sıraya çıkarsa 30 günde beklenen ek tıklama</h2>${tablo(s.firsatlar, [['sira', '#', 1], ['tur', 'Tür'], ['ad', 'Ad'], ['gosterim', 'Gösterim', 1], ['pozisyon', 'Sıra', 1], ['ek_tik_30g', 'Ek tık', 1], ['kanit', 'Kanıt']],
      (r) => gb(`[${ad[site]}] Fırsat: ${r.ad}`, `Site: ${ad[site]}\nTür: ${r.tur}\nAd: ${r.ad}\nGösterim: ${r.gosterim}, sıra: ${r.pozisyon}, beklenen ek tık: ${r.ek_tik_30g}\n\nNotum / kararım:\n`))}</section>`);
    if (s.seo) {
      const kats = s.seo.kategoriler.map((c) => `<tr><td>${kacis(kat[c.kategori] || c.kategori)}</td><td class="sag">${c.puan}</td><td><div class="cubuk"><span style="width:${c.puan}%"></span></div></td><td class="sag">${c.hata}</td><td class="sag">${c.uyari}</td></tr>`).join('');
      k.push(`<section class="kart"><h2>SEO ve GEO denetimi: kategoriler</h2><table><thead><tr><th>Kategori</th><th class="sag">Puan</th><th></th><th class="sag">Hata</th><th class="sag">Uyarı</th></tr></thead><tbody>${kats}</tbody></table></section>`);
      k.push(`<section class="kart"><h2>Denetim bulguları (önce hatalar)</h2>${tablo(s.seo.bulgular.map((b) => ({ ...b, kategori: kat[b.kategori] || b.kategori, durum: b.durum })), [['durum', 'Durum'], ['kategori', 'Kategori'], ['mesaj', 'Bulgu'], ['sayfa', 'Sayfa']],
        (r) => gb(`[${ad[site]}] Denetim: ${r.kural}`, `Site: ${ad[site]}\nKural: ${r.kural}\nDurum: ${r.durum}\nBulgu: ${r.mesaj}\nSayfa: ${r.sayfa}\n\nNotum / kararım:\n`)).replace(/<td class="">(fail|warn)<\/td>/g, (m, d) => `<td><span class="etiket ${d}">${d === 'fail' ? 'hata' : 'uyarı'}</span></td>`)}</section>`);
    }
    k.push(`<section class="izgara">
      <div class="kart"><h2>En çok gösterim alan sorgular</h2>${tablo(s.sorgular, [['sorgu', 'Sorgu'], ['gosterim', 'Gösterim', 1], ['tiklama', 'Tık', 1], ['pozisyon', 'Sıra', 1]])}</div>
      <div class="kart"><h2>En çok gösterim alan sayfalar</h2>${tablo((s.sayfalar || []).map((r) => ({ ...r, sayfa: String(r.sayfa).replace(/^https?:\/\/[^/]+/, '') })), [['sayfa', 'Sayfa'], ['gosterim', 'Gösterim', 1], ['tiklama', 'Tık', 1], ['pozisyon', 'Sıra', 1]])}</div>
    </section>`);
    k.push(`<section class="izgara">
      <div class="kart"><h2>Ülkeler</h2>${tablo(s.ulkeler, [['ulke', 'Ülke'], ['gosterim', 'Gösterim', 1], ['tiklama', 'Tık', 1], ['pozisyon', 'Sıra', 1]])}</div>
      <div class="kart"><h2>Yapay zekâ tarayıcıları (Cloudflare${s.cloudflare_donem?.length ? ', ' + s.cloudflare_donem.join(' – ') : ''})</h2>${tablo(s.yapay_zeka_botlari, [['bot_adi', 'Tarayıcı'], ['sinif', 'Amaç'], ['istek', 'İstek', 1]])}</div>
    </section>`);
    k.push(haftalikBolumu());
    k.push(oneriBolumu());
    k.push(yzBolumu());
    k.push(etkiBolumu());
    k.push(`<section class="kart"><h2>Gelen geri bildirimler</h2>${tablo(veri.geri_bildirim, [['no', '#', 1], ['baslik', 'Başlık'], ['durum', 'Durum'], ['acilis', 'Tarih']])}
      <p class="soluk">${gb('Genel geri bildirim', 'Panoyla ilgili notum:\n')} · <a href="https://github.com/${veri.depo}/issues" target="_blank" rel="noopener">Tüm notlar ↗</a></p></section>`);
    document.getElementById('icerik').innerHTML = k.join('');
  }

  document.querySelectorAll('.sekmeler button').forEach((b) => b.addEventListener('click', () => { site = b.dataset.site; history.replaceState(null, '', '#' + site); ciz(); }));
  fetch('veri.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => {
    veri = v;
    document.getElementById('uretim').textContent = `Son güncelleme: ${new Date(v.uretim).toLocaleString('tr-TR')}`;
    ciz();
    return durumYenile().then(ciz);
  }).catch(() => { document.getElementById('uretim').textContent = 'Veri yüklenemedi.'; });
})();
