/**
 * Parola kapısı (Vercel Routing Middleware). Hobby planda üretim adresi Vercel girişiyle kapatılamıyor,
 * bu yüzden her istek burada denetlenir. Parola Vercel ortam değişkeni PANO_PAROLA'dan okunur;
 * tanımlı değilse pano herkese kapalıdır (kapalı başla). Kullanıcı adı önemsizdir.
 */
export const config = { matcher: '/(.*)' }

function esit(a, b) {
  if (a.length !== b.length) return false
  let f = 0
  for (let i = 0; i < a.length; i++) f |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return f === 0
}

export default function middleware(request) {
  const parola = process.env.PANO_PAROLA
  if (!parola) {
    return new Response('Pano kapalı: Vercel projesinde PANO_PAROLA ortam değişkeni tanımlı değil.', {
      status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' },
    })
  }
  const baslik = request.headers.get('authorization') || ''
  if (baslik.startsWith('Basic ')) {
    try {
      const cozulen = atob(baslik.slice(6))
      const girilen = cozulen.slice(cozulen.indexOf(':') + 1)
      if (esit(girilen, parola)) return undefined
    } catch {
      /* bozuk başlık: aşağıda yeniden sorulur */
    }
  }
  return new Response('Parola gerekli.', {
    status: 401,
    headers: { 'www-authenticate': 'Basic realm="Gorunurluk panosu", charset="UTF-8"', 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' },
  })
}
