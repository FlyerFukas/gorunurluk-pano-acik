const { onayAkisi } = require('./_onay')

module.exports = async (req, res) => {
  const veriCek = () => fetch(`https://${req.headers.host}/veri.json`, { headers: { authorization: req.headers.authorization || '' } }).then((r) => r.json())
  const r = await onayAkisi({ metot: req.method, basliklar: req.headers, govde: req.body, env: process.env, fetchFn: fetch, veriCek })
  res.status(r.kod).setHeader('Cache-Control', 'no-store').json(r.govde)
}
