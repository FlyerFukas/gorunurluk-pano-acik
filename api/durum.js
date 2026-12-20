const { durumAkisi } = require('./_onay')

module.exports = async (req, res) => {
  const r = await durumAkisi({ metot: req.method, basliklar: req.headers, env: process.env, fetchFn: fetch })
  res.status(r.kod).setHeader('Cache-Control', 'no-store').json(r.govde)
}
