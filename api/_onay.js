/**
 * Pano onay akışı (Vercel işlevi, pano parolasının arkasında: middleware.js her isteği denetler).
 * Anahtar: ortam değişkeni GH_ONAY_TOKEN (Sensitive). Yalnız düzeltme deposunda (varsayılan KULLANICI/DEPO)
 * issue, etiket ve PR yazar; başka hiçbir şey yapmaz. Motorun adı hiçbir çıktıda geçmez.
 *
 * Eylemler (POST /api/onay): onay, ret, yayinla, revize, geri_al. Durum okuma: GET /api/durum.
 * Her değişiklik ayrı issue + ayrı etiket (gv-<iş kimliği>). "yayinla" PR'ı BİRLEŞTİRİR = iki site CANLIYA çıkar.
 */
'use strict'

const DEPO_VARSAYILAN = 'KULLANICI/DEPO'
const ID = /^\d{4}-W\d{2}-\d{2,3}$/
const BLOK = (ad) => [`<!-- gorunurluk-${ad}:json -->`, `<!-- /gorunurluk-${ad}:json -->`]
const ETIKET_RENK = { 'oneri-onay': '0e8a16', 'oneri-ret': 'b60205', revize: 'fbca04', gv: '5319e7' }

function bloktanOku(metin, ad) {
  const [bas, son] = BLOK(ad)
  if (!metin || !metin.includes(bas)) return null
  const ham = metin.split(bas)[1].split(son)[0].trim().replace(/^```json/, '').replace(/```$/, '').trim()
  try { return JSON.parse(ham) } catch { return null }
}

function ghIstemci(env, fetchFn) {
  const depo = env.GH_ONAY_DEPO || DEPO_VARSAYILAN
  return {
    depo,
    async cagri(metot, yol, govde) {
      const r = await fetchFn(`https://api.github.com/repos/${depo}${yol}`, {
        method: metot,
        headers: { Authorization: `Bearer ${env.GH_ONAY_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'gorunurluk-pano', 'Content-Type': 'application/json' },
        body: govde === undefined ? undefined : JSON.stringify(govde),
      })
      let json = null
      try { json = await r.json() } catch { /* gövde yok */ }
      return { durum: r.status, json }
    },
  }
}

async function etiketVar(gh, ad, renk) {
  const r = await gh.cagri('POST', '/labels', { name: ad, color: renk })
  return r.durum === 201 || r.durum === 422 // 422: zaten var
}

const gvEtiket = (e) => (e.labels || []).map((l) => l.name).find((n) => n.startsWith('gv-'))

function giris(girdi) {
  const { env, metot, basliklar } = girdi
  if (!env.GH_ONAY_TOKEN) return { kod: 503, govde: { hata: 'Onay bağlantısı kapalı: GH_ONAY_TOKEN ortam değişkeni tanımlı değil.' } }
  if (metot === 'POST') {
    if (basliklar['x-pano'] !== '1' || !String(basliklar['content-type'] || '').includes('application/json')) return { kod: 400, govde: { hata: 'Geçersiz istek.' } }
    const o = basliklar.origin
    if (o && new URL(o).host !== basliklar.host) return { kod: 403, govde: { hata: 'Başka kaynaktan gelen istek reddedildi.' } }
  }
  return null
}

function ozet(is) {
  const s = (is.sayfalar || []).map((x) => `- ${x.rol}: ${x.url}`).join('\n')
  return `${is.baslik}\n\n**Düzeltme türü:** ${is.duzeltme_turu}\n\n${s}\n\n**Önerilen:** ${is.oneri}\n`
}

async function onayAkisi(girdi) {
  const k = giris(girdi)
  if (k) return k
  if (girdi.metot !== 'POST') return { kod: 405, govde: { hata: 'Yalnız POST.' } }
  const g = girdi.govde || {}
  const gh = ghIstemci(girdi.env, girdi.fetchFn)
  const eylem = g.eylem

  if (eylem === 'onay' || eylem === 'ret') {
    if (!ID.test(String(g.is_kimligi || ''))) return { kod: 400, govde: { hata: 'Geçersiz iş kimliği.' } }
    const veri = await girdi.veriCek()
    const is = ((veri.haftalik || {}).isler || []).find((x) => x.is_kimligi === g.is_kimligi)
    if (!is) return { kod: 404, govde: { hata: 'Bu iş güncel haftalık pakette yok (yenilemeyi dene).' } }
    const gv = `gv-${is.is_kimligi}`
    const var_ = await gh.cagri('GET', `/issues?labels=${encodeURIComponent(gv)}&state=all&per_page=5`)
    const eski = (var_.json || []).filter((x) => !x.pull_request)
    if (eski.length) return { kod: 409, govde: { hata: 'Bu iş için kayıt zaten var.', issue: eski[0].number, url: eski[0].html_url } }
    const etiket = eylem === 'onay' ? 'oneri-onay' : 'oneri-ret'
    await etiketVar(gh, etiket, ETIKET_RENK[etiket])
    await etiketVar(gh, gv, ETIKET_RENK.gv)
    const [bas, son] = BLOK('is')
    const yuk = { sema: 'gorunurluk-is/1', eylem, hafta: (veri.haftalik || {}).hafta, zaman: new Date().toISOString(), is }
    const r = await gh.cagri('POST', '/issues', {
      title: `${eylem === 'onay' ? 'Görünürlük düzeltmesi' : 'Görünürlük önerisi reddedildi'} ${is.is_kimligi}: ${is.baslik}`.slice(0, 250),
      body: `${eylem === 'onay' ? 'Furkan panodan onayladı. Düzeltme PR\'ı bu etiketle açılır (`' + gv + '`), iki sitede birlikte (K69).' : 'Furkan panodan reddetti. Aynı kanıtla 4 hafta tekrar önerilmez.'}\n\n${ozet(is)}\n${bas}\n\`\`\`json\n${JSON.stringify(yuk, null, 1)}\n\`\`\`\n${son}`,
      labels: [etiket, gv],
    })
    if (r.durum !== 201) return { kod: 502, govde: { hata: `GitHub issue açamadı (HTTP ${r.durum}).` } }
    if (eylem === 'ret') await gh.cagri('PATCH', `/issues/${r.json.number}`, { state: 'closed', state_reason: 'not_planned' })
    return { kod: 201, govde: { tamam: true, eylem, issue: r.json.number, url: r.json.html_url } }
  }

  if (eylem === 'yayinla' || eylem === 'revize' || eylem === 'geri_al') {
    const no = Number(g.pr)
    if (!Number.isInteger(no) || no < 1) return { kod: 400, govde: { hata: 'Geçersiz PR numarası.' } }
    const p = await gh.cagri('GET', `/pulls/${no}`)
    if (p.durum !== 200) return { kod: 404, govde: { hata: 'PR bulunamadı.' } }
    const gv = gvEtiket(p.json)
    if (!gv) return { kod: 403, govde: { hata: 'Bu PR görünürlük düzeltmesi değil (gv- etiketi yok).' } }
    if (eylem === 'yayinla') {
      if (p.json.state !== 'open' || p.json.draft || p.json.base.ref !== 'main') return { kod: 409, govde: { hata: 'PR açık, taslak değil ve main hedefli olmalı.' } }
      if (p.json.mergeable === false) return { kod: 409, govde: { hata: 'PR birleştirilemiyor (çakışma var).' } }
      const m = await gh.cagri('PUT', `/pulls/${no}/merge`, { merge_method: 'squash', commit_title: `${p.json.title} (#${no})`.slice(0, 200) })
      if (m.durum !== 200) return { kod: 502, govde: { hata: `Birleştirilemedi (HTTP ${m.durum}): ${(m.json && m.json.message) || ''}` } }
      return { kod: 200, govde: { tamam: true, eylem, birlesti: true, sha: m.json.sha } }
    }
    if (eylem === 'revize') {
      const not = String(g.not || '').trim().slice(0, 1500)
      if (!not) return { kod: 400, govde: { hata: 'Revize için bir not yaz.' } }
      if (p.json.state !== 'open') return { kod: 409, govde: { hata: 'Revize yalnız açık PR için.' } }
      await etiketVar(gh, 'revize', ETIKET_RENK.revize)
      await gh.cagri('POST', `/issues/${no}/comments`, { body: `Revize isteği (pano): ${not}` })
      const e = await gh.cagri('POST', `/issues/${no}/labels`, { labels: ['revize'] })
      if (e.durum >= 300) return { kod: 502, govde: { hata: `Etiket eklenemedi (HTTP ${e.durum}).` } }
      return { kod: 200, govde: { tamam: true, eylem } }
    }
    // geri_al: yalnız birleşmiş PR için; yeni bir onay issue'su açılır, düzeltme hattı geri alma PR'ı üretir.
    if (!p.json.merged) return { kod: 409, govde: { hata: 'Geri alma yalnız birleşmiş PR için.' } }
    const gv2 = `gv-geri-${no}`
    const var_ = await gh.cagri('GET', `/issues?labels=${encodeURIComponent(gv2)}&state=all&per_page=5`)
    const eski = (var_.json || []).filter((x) => !x.pull_request)
    if (eski.length) return { kod: 409, govde: { hata: 'Bu PR için geri alma kaydı zaten var.', issue: eski[0].number, url: eski[0].html_url } }
    await etiketVar(gh, 'oneri-onay', ETIKET_RENK['oneri-onay'])
    await etiketVar(gh, gv2, ETIKET_RENK.gv)
    const [bas, son] = BLOK('is')
    const is = { is_kimligi: `geri-${no}`, tur: 'geri_al', duzeltme_turu: 'geri_al', baslik: `PR #${no} geri alınsın (ölçüm kötüleşme gösterdi)`, oneri: `PR #${no} değişikliğini geri al; ayrı PR aç.`, pr: no, sayfalar: [] }
    const r = await gh.cagri('POST', '/issues', {
      title: `Görünürlük düzeltmesi geri alınsın: PR #${no}`,
      body: `Furkan panodan geri alma istedi.\n\n${is.oneri}\n\n${bas}\n\`\`\`json\n${JSON.stringify({ sema: 'gorunurluk-is/1', eylem: 'geri_al', zaman: new Date().toISOString(), is }, null, 1)}\n\`\`\`\n${son}`,
      labels: ['oneri-onay', gv2],
    })
    if (r.durum !== 201) return { kod: 502, govde: { hata: `GitHub issue açamadı (HTTP ${r.durum}).` } }
    return { kod: 201, govde: { tamam: true, eylem, issue: r.json.number, url: r.json.html_url } }
  }
  return { kod: 400, govde: { hata: 'Bilinmeyen eylem.' } }
}

async function durumAkisi(girdi) {
  const k = giris(girdi)
  if (k) return k
  const gh = ghIstemci(girdi.env, girdi.fetchFn)
  const [i1, i2, pr] = await Promise.all([
    gh.cagri('GET', '/issues?labels=oneri-onay&state=all&per_page=100&sort=created&direction=desc'),
    gh.cagri('GET', '/issues?labels=oneri-ret&state=all&per_page=100&sort=created&direction=desc'),
    gh.cagri('GET', '/pulls?state=all&per_page=100&sort=created&direction=desc'),
  ])
  if (i1.durum !== 200 || pr.durum !== 200) return { kod: 502, govde: { hata: `GitHub okunamadı (HTTP ${i1.durum}/${pr.durum}).` } }
  const prler = {}
  for (const p of pr.json) { const gv = gvEtiket(p); if (gv && !prler[gv]) prler[gv] = p }
  const kayit = (e, ret) => {
    const gv = gvEtiket(e)
    const yuk = bloktanOku(e.body, 'is') || {}
    const is = yuk.is || {}
    const p = prler[gv]
    let asama = ret ? 'ret' : e.state === 'closed' && !p ? 'kapandi' : 'onaylandi'
    if (p) asama = p.merged_at ? 'yayinda' : p.state === 'open' ? ((p.labels || []).some((l) => l.name === 'revize') ? 'revize' : 'onizleme') : 'kapandi'
    const onizleme = p ? (bloktanOkuMetin(p.body, 'onizleme') || '').slice(0, 4000) : ''
    return {
      id: is.is_kimligi || gv, gv, tur: is.tur, duzeltme_turu: is.duzeltme_turu, baslik: is.baslik || e.title, sayfalar: is.sayfalar || [],
      anahtar: is.anahtar, asama, acilis: e.created_at,
      issue: { no: e.number, url: e.html_url, durum: e.state },
      pr: p ? { no: p.number, url: p.html_url, dosyalar_url: `${p.html_url}/files`, durum: p.state, birlesti: !!p.merged_at, birlesme: p.merged_at, baslik: p.title, onizleme } : null,
    }
  }
  const isler = [...i1.json.filter((e) => !e.pull_request).map((e) => kayit(e, false)), ...(i2.json || []).filter((e) => !e.pull_request).map((e) => kayit(e, true))]
  return { kod: 200, govde: { guncelleme: new Date().toISOString(), depo: gh.depo, isler } }
}

function bloktanOkuMetin(metin, ad) {
  const [bas, son] = [`<!-- gorunurluk-${ad} -->`, `<!-- /gorunurluk-${ad} -->`]
  if (!metin || !metin.includes(bas)) return ''
  return metin.split(bas)[1].split(son)[0].trim()
}

module.exports = { onayAkisi, durumAkisi, bloktanOku, ID }
