// node --test test/  : GitHub çağrıları sahte, ağ yok.
const test = require('node:test')
const assert = require('node:assert')
const { onayAkisi, durumAkisi } = require('../api/_onay')

const IS = { is_kimligi: '2026-W51-01', tur: 'sorgu_kumesi', duzeltme_turu: 'baslik_aciklama', baslik: 'Örnek', anahtar: 'a|b|/x|', oneri: 'Başlığı yaz',
  sayfalar: [{ site: 'demoa', yol: '/en/a', url: 'https://demo-a.example/en/a', rol: 'duzeltilecek' }] }
const veriCek = async () => ({ haftalik: { hafta: '2026-W51', isler: [IS] } })
const env = { GH_ONAY_TOKEN: 'sahte' }
const bas = { 'x-pano': '1', 'content-type': 'application/json', host: 'pano.test', origin: 'https://pano.test' }

function sahteGh(durumlar = {}) {
  const log = []
  const f = async (url, o) => {
    const yol = url.replace('https://api.github.com/repos/KULLANICI/DEPO', '')
    const govde = o.body ? JSON.parse(o.body) : undefined
    log.push({ metot: o.method, yol, govde, auth: o.headers.Authorization })
    const anahtar = `${o.method} ${yol.split('?')[0]}`
    const d = durumlar[anahtar]
    const r = typeof d === 'function' ? d(govde, yol) : d || { durum: 200, json: {} }
    return { status: r.durum, json: async () => r.json }
  }
  return { f, log }
}
const girdi = (g, govde, extra = {}) => ({ metot: 'POST', basliklar: bas, govde, env, fetchFn: g.f, veriCek, ...extra })

test('jeton yoksa kapalı, başlıksız istek reddedilir, başka kaynak reddedilir', async () => {
  const g = sahteGh()
  assert.strictEqual((await onayAkisi(girdi(g, {}, { env: {} }))).kod, 503)
  assert.strictEqual((await onayAkisi(girdi(g, {}, { basliklar: { ...bas, 'x-pano': '' } }))).kod, 400)
  assert.strictEqual((await onayAkisi(girdi(g, {}, { basliklar: { ...bas, origin: 'https://kotu.example' } }))).kod, 403)
  assert.strictEqual(g.log.length, 0)
})

test('onay: iki etiketli issue açar, makine okur blok içerir; ikinci kez 409', async () => {
  const g = sahteGh({ 'GET /issues': { durum: 200, json: [] }, 'POST /issues': { durum: 201, json: { number: 21, html_url: 'https://github.com/KULLANICI/DEPO/issues/21' } } })
  const r = await onayAkisi(girdi(g, { eylem: 'onay', is_kimligi: '2026-W51-01' }))
  assert.strictEqual(r.kod, 201)
  const p = g.log.find((x) => x.metot === 'POST' && x.yol === '/issues')
  assert.deepStrictEqual(p.govde.labels, ['oneri-onay', 'gv-2026-W51-01'])
  assert.match(p.govde.body, /gorunurluk-is:json/)
  assert.strictEqual(p.auth, 'Bearer sahte')
  const g2 = sahteGh({ 'GET /issues': { durum: 200, json: [{ number: 21, html_url: 'u' }] } })
  assert.strictEqual((await onayAkisi(girdi(g2, { eylem: 'onay', is_kimligi: '2026-W51-01' }))).kod, 409)
})

test('ret: etiketli issue açar ve kapatır; paket dışı iş 404, kötü kimlik 400', async () => {
  const g = sahteGh({ 'GET /issues': { durum: 200, json: [] }, 'POST /issues': { durum: 201, json: { number: 22, html_url: 'u' } } })
  assert.strictEqual((await onayAkisi(girdi(g, { eylem: 'ret', is_kimligi: '2026-W51-01' }))).kod, 201)
  assert.deepStrictEqual(g.log.find((x) => x.metot === 'POST' && x.yol === '/issues').govde.labels, ['oneri-ret', 'gv-2026-W51-01'])
  const k = g.log.find((x) => x.metot === 'PATCH')
  assert.strictEqual(k.yol, '/issues/22'); assert.strictEqual(k.govde.state, 'closed')
  assert.strictEqual((await onayAkisi(girdi(g, { eylem: 'ret', is_kimligi: '2026-W51-99' }))).kod, 404)
  assert.strictEqual((await onayAkisi(girdi(g, { eylem: 'ret', is_kimligi: '../x' }))).kod, 400)
})

const PR = (e = {}) => ({ number: 30, state: 'open', draft: false, merged: false, mergeable: true, base: { ref: 'main' }, title: 'Örnek başlık', labels: [{ name: 'gv-2026-W51-01' }], ...e })

test('yayına al: yalnız gv- etiketli, açık, main hedefli PR birleşir', async () => {
  const g = sahteGh({ 'GET /pulls/30': { durum: 200, json: PR() }, 'PUT /pulls/30/merge': { durum: 200, json: { sha: 'abc' } } })
  const r = await onayAkisi(girdi(g, { eylem: 'yayinla', pr: 30 }))
  assert.strictEqual(r.kod, 200); assert.strictEqual(r.govde.birlesti, true)
  assert.strictEqual(g.log.find((x) => x.metot === 'PUT').govde.merge_method, 'squash')
  for (const kotu of [PR({ labels: [] }), PR({ draft: true }), PR({ base: { ref: 'dev' } }), PR({ state: 'closed' }), PR({ mergeable: false })]) {
    const h = sahteGh({ 'GET /pulls/30': { durum: 200, json: kotu } })
    const s = await onayAkisi(girdi(h, { eylem: 'yayinla', pr: 30 }))
    assert.ok(s.kod === 403 || s.kod === 409, JSON.stringify(s))
    assert.ok(!h.log.some((x) => x.metot === 'PUT'))
  }
})

test('revize: not şart, yorum + revize etiketi; geri al: yalnız birleşmiş PR', async () => {
  const g = sahteGh({ 'GET /pulls/30': { durum: 200, json: PR() }, 'POST /issues/30/comments': { durum: 201, json: {} }, 'POST /issues/30/labels': { durum: 200, json: [] } })
  assert.strictEqual((await onayAkisi(girdi(g, { eylem: 'revize', pr: 30, not: '' }))).kod, 400)
  assert.strictEqual((await onayAkisi(girdi(g, { eylem: 'revize', pr: 30, not: 'Başlığı kısalt' }))).kod, 200)
  assert.ok(g.log.some((x) => x.yol === '/issues/30/labels' && x.govde.labels[0] === 'revize'))
  const h = sahteGh({ 'GET /pulls/30': { durum: 200, json: PR() } })
  assert.strictEqual((await onayAkisi(girdi(h, { eylem: 'geri_al', pr: 30 }))).kod, 409)
  const m = sahteGh({ 'GET /pulls/30': { durum: 200, json: PR({ state: 'closed', merged: true }) }, 'GET /issues': { durum: 200, json: [] }, 'POST /issues': { durum: 201, json: { number: 40, html_url: 'u' } } })
  const r = await onayAkisi(girdi(m, { eylem: 'geri_al', pr: 30 }))
  assert.strictEqual(r.kod, 201)
  assert.deepStrictEqual(m.log.find((x) => x.metot === 'POST' && x.yol === '/issues').govde.labels, ['oneri-onay', 'gv-geri-30'])
})

test('durum: onay/ret issue ve PR aşamaları birleşir', async () => {
  const isu = (n, gv, eylem, durum = 'open') => ({ number: n, state: durum, html_url: `u${n}`, created_at: '2026-12-14T08:00:00Z', labels: [{ name: gv }],
    body: `x\n<!-- gorunurluk-is:json -->\n\`\`\`json\n${JSON.stringify({ eylem, is: { ...IS, is_kimligi: gv.slice(3) } })}\n\`\`\`\n<!-- /gorunurluk-is:json -->` })
  const g = sahteGh({
    'GET /issues': (_, yol) => (yol.includes('oneri-onay') ? { durum: 200, json: [isu(21, 'gv-2026-W51-01', 'onay'), isu(23, 'gv-2026-W51-02', 'onay')] } : { durum: 200, json: [isu(22, 'gv-2026-W51-03', 'ret', 'closed')] }),
    'GET /pulls': { durum: 200, json: [{ number: 30, state: 'open', merged_at: null, html_url: 'p30', title: 't', labels: [{ name: 'gv-2026-W51-01' }], body: '<!-- gorunurluk-onizleme -->\nİki sitede başlık değişti\n<!-- /gorunurluk-onizleme -->' }] },
  })
  const r = await durumAkisi({ metot: 'GET', basliklar: bas, env, fetchFn: g.f })
  assert.strictEqual(r.kod, 200)
  const a = Object.fromEntries(r.govde.isler.map((i) => [i.id, i.asama]))
  assert.deepStrictEqual(a, { '2026-W51-01': 'onizleme', '2026-W51-02': 'onaylandi', '2026-W51-03': 'ret' })
  assert.match(r.govde.isler.find((i) => i.id === '2026-W51-01').pr.onizleme, /başlık değişti/)
})
