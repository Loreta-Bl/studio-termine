// ---- Sesioni (token-i ruhet në pajisjen e përdorueses)
const CELESI_TOKEN = 'glamour_token'
export function merrToken() {
  try { return localStorage.getItem(CELESI_TOKEN) } catch { return null }
}
export function ruajToken(t) {
  try { t ? localStorage.setItem(CELESI_TOKEN, t) : localStorage.removeItem(CELESI_TOKEN) } catch { /* pa rëndësi */ }
}

async function kerkese(url, opsione = {}) {
  const token = merrToken()
  const r = await fetch(url, {
    ...opsione,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  })
  if (r.status === 401 && !url.startsWith('/api/auth/hyr')) {
    ruajToken(null)
    window.dispatchEvent(new Event('glamour:dil'))
  }
  if (r.status === 204) return null
  const te_dhenat = await r.json().catch(() => null)
  if (!r.ok) {
    const d = te_dhenat?.detail
    const gabim = new Error(
      typeof d === 'string' ? d : d?.mesazhi || (Array.isArray(d) ? 'Kontrollo fushat e formës' : 'Ndodhi një gabim')
    )
    gabim.status = r.status
    gabim.alternativa = d?.alternativa || []
    throw gabim
  }
  return te_dhenat
}

const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
const json = (method, body) => ({ method, body: JSON.stringify(body) })

export const api = {
  kodiRiStudios: () => kerkese('/api/studio/kodi-ri', { method: 'POST' }),
  regjistrohu: (d) => kerkese('/api/auth/regjistrohu', json('POST', d)),
  hyr: (d) => kerkese('/api/auth/hyr', json('POST', d)),
  une: () => kerkese('/api/auth/une'),
  dil: () => kerkese('/api/auth/dil', { method: 'POST' }),
  harrova: (email) => kerkese('/api/auth/harrova', json('POST', { email })),
  rivendos: (d) => kerkese('/api/auth/rivendos', json('POST', d)),
  ndryshoFjalekalimin: (d) => kerkese('/api/auth/fjalekalimi', json('PUT', d)),
  ruajProfilin: (d) => kerkese('/api/profili', json('PUT', d)),
  perdoruesit: () => kerkese('/api/perdoruesit'),
  ndryshoPerdoruesin: (id, d) => kerkese(`/api/perdoruesit/${id}`, json('PUT', d)),
  kodiPerdoruesit: (id) => kerkese(`/api/perdoruesit/${id}/kodi`, { method: 'POST' }),
  fshiPerdoruesin: (id) => kerkese(`/api/perdoruesit/${id}`, { method: 'DELETE' }),

  cilesimet: () => kerkese('/api/cilesimet'),
  ruajCilesimet: (c) => kerkese('/api/cilesimet', json('PUT', c)),

  stafi: () => kerkese('/api/stafi'),
  shtoStaf: (s) => kerkese('/api/stafi', json('POST', s)),
  ndryshoStaf: (id, s) => kerkese(`/api/stafi/${id}`, json('PUT', s)),
  fshiStaf: (id) => kerkese(`/api/stafi/${id}`, { method: 'DELETE' }),
  ruajCmimetStafit: (id, lista) => kerkese(`/api/stafi/${id}/cmimet`, json('PUT', lista)),

  sherbimet: () => kerkese('/api/sherbimet'),
  shtoSherbim: (s) => kerkese('/api/sherbimet', json('POST', s)),
  ndryshoSherbim: (id, s) => kerkese(`/api/sherbimet/${id}`, json('PUT', s)),
  fshiSherbim: (id) => kerkese(`/api/sherbimet/${id}`, { method: 'DELETE' }),

  terminet: () => kerkese('/api/terminet'),
  shtoTermin: (t, lejo = false) => kerkese(`/api/terminet?lejo_perplasje=${lejo}`, json('POST', t)),
  ndryshoTermin: (id, t, lejo = false) => kerkese(`/api/terminet/${id}?lejo_perplasje=${lejo}`, json('PUT', t)),
  ndryshoStatusin: (id, statusi) => kerkese(`/api/terminet/${id}/statusi?statusi=${statusi}`, { method: 'PATCH' }),
  paguaj: (id) => kerkese(`/api/terminet/${id}/paguaj`, { method: 'POST' }),
  fshiTermin: (id) => kerkese(`/api/terminet/${id}`, { method: 'DELETE' }),
  fshiPerfunduarat: (perfshiAnuluara) =>
    kerkese(`/api/terminet/perfunduara?perfshi_anuluara=${perfshiAnuluara}`, { method: 'DELETE' }),

  oraret: (p) => kerkese(`/api/oraret?${q(p)}`),
  cmimi: (p) => kerkese(`/api/cmimi?${q(p)}`),
  klientet: () => kerkese('/api/klientet'),
  statistikat: (viti) => kerkese(`/api/statistikat?viti=${viti}`),
  demo: () => kerkese('/api/demo', { method: 'POST' }),
}

export const KATEGORITE = {
  nuse: { emri: 'Nuse', ngjyra: '#9c2f5a', ikona: 'kurore' },
  rregullt: { emri: 'E rregullt', ngjyra: '#7a5c99', ikona: 'stafi' },
  shoqeruese: { emri: 'Shoqëruese', ngjyra: '#b8784a', ikona: 'grup' },
  evente: { emri: 'Evente', ngjyra: '#3f8073', ikona: 'kalendari' },
}
export const STATUSET = { konfirmuar: 'Konfirmuar', ne_pritje: 'Në pritje', perfunduar: 'Përfunduar', anuluar: 'Anuluar' }
export const VENDET = { salon: 'Në sallon', shtepi: 'Në shtëpi', hotel: 'Në hotel' }
export const ROLET = { kryesore: 'Artiste kryesore', punetore: 'Punëtore' }
export const MUAJT = ['Janar', 'Shkurt', 'Mars', 'Prill', 'Maj', 'Qershor', 'Korrik', 'Gusht', 'Shtator', 'Tetor', 'Nëntor', 'Dhjetor']
export const DITET = ['Hën', 'Mar', 'Mër', 'Enj', 'Pre', 'Sht', 'Die']
export const DITET_PLOTE = ['E diel', 'E hënë', 'E martë', 'E mërkurë', 'E enjte', 'E premte', 'E shtunë']

export const FOTO_HERO = 'https://images.unsplash.com/photo-1776267884812-14f88da5854e'
export const FOTO_STUDIO = 'https://images.unsplash.com/photo-1551723454-7565a1f5b161'

// Foto me madhësi të optimizuar (Unsplash) ose data-URL e ngarkuar nga përdoruesi
export function foto(url, w = 600, h) {
  if (!url) return null
  if (!url.includes('images.unsplash.com')) return url
  return `${url.split('?')[0]}?w=${w}${h ? `&h=${h}&fit=crop` : ''}&q=70&auto=format`
}

export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const ngaIso = (s) => {
  const [v, m, d] = s.split('-').map(Number)
  return new Date(v, m - 1, d)
}
export const formatoDaten = (s, meVit = true) => {
  const [v, m, d] = s.split('-').map(Number)
  return `${d} ${MUAJT[m - 1]}${meVit ? ` ${v}` : ''}`
}
export const ditaJaves = (s) => DITET_PLOTE[ngaIso(s).getDay()]
export const euro = (n) => `${Number(n || 0).toLocaleString('de-DE', { maximumFractionDigits: 2 })} €`
export const inicialet = (emri = '') => emri.split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase()
export const minuta = (ora) => {
  const [h, m] = ora.split(':').map(Number)
  return h * 60 + m
}

export function linkWhatsApp(t) {
  if (!t.telefoni) return null
  let nr = t.telefoni.replace(/[^\d+]/g, '')
  if (nr.startsWith('00')) nr = '+' + nr.slice(2)
  if (nr.startsWith('0')) nr = '+383' + nr.slice(1)
  nr = nr.replace('+', '')
  const emri = t.klienti.split(' ')[0]
  const vendi = t.vendi === 'salon' ? 'në sallon' : t.adresa ? `në ${t.adresa}` : VENDET[t.vendi].toLowerCase()
  const mbetja = t.mbetja > 0 ? ` Mbetja për pagesë: ${euro(t.mbetja)}.` : ''
  const msg =
    `Përshëndetje ${emri}! 💄 Ju kujtojmë terminin tuaj për "${t.sherbimi}" ` +
    `më ${formatoDaten(t.data)} në ora ${t.ora}, ${vendi}.${mbetja} Ju lutem konfirmoni. Faleminderit! ✨`
  return `whatsapp://send?phone=${nr}&text=${encodeURIComponent(msg)}`
}

export function diteDeri(dataIso) {
  const [v, m, d] = dataIso.split('-').map(Number)
  const sot = new Date()
  return Math.round((Date.UTC(v, m - 1, d) - Date.UTC(sot.getFullYear(), sot.getMonth(), sot.getDate())) / 86400000)
}
export function teksDitesh(n) {
  if (n === 0) return 'Sot'
  if (n === 1) return 'Nesër'
  if (n === -1) return 'Dje'
  return n > 0 ? `Pas ${n} ditësh` : `Para ${-n} ditësh`
}

// Zvogëlon një foto të ngarkuar në data-URL.
// katror=true → prerje katrore (profili i stafit); përndryshe ruan formën, me gjerësi maks.
export function lexoFoton(file, madhesia = 320, katror = true) {
  return new Promise((ok, gabim) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      if (katror) {
        c.width = c.height = madhesia
        const ana = Math.min(img.width, img.height)
        c.getContext('2d').drawImage(img, (img.width - ana) / 2, (img.height - ana) / 2, ana, ana, 0, 0, madhesia, madhesia)
      } else {
        const sh = Math.min(1, madhesia / img.width)
        c.width = Math.round(img.width * sh)
        c.height = Math.round(img.height * sh)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      }
      ok(c.toDataURL('image/jpeg', 0.84))
      URL.revokeObjectURL(img.src)
    }
    img.onerror = gabim
    img.src = URL.createObjectURL(file)
  })
}

// Çmimi bazë i listës sipas rolit (kur personi s'ka çmim të vetin)
export const cmimiBaze = (sherbimi, roli) => (roli === 'kryesore' ? sherbimi.cmimi_kryesore || sherbimi.cmimi : sherbimi.cmimi)
// Çmimi i një personi për një shërbim (i veti, ose ai bazë)
export const cmimiIStafit = (sherbimi, staf) => staf.cmimet?.[sherbimi.id]?.cmimi ?? cmimiBaze(sherbimi, staf.roli)
export const eKryen = (sherbimi, staf) => staf.cmimet?.[sherbimi.id]?.kryen !== false

export const ROLET_LLOGARIE = { admin: 'Administratore', kryesore: 'Kryesore', punetore: 'Punëtore' }
export const STATUSET_LLOGARIE = { aktiv: 'Aktive', ne_pritje: 'Në pritje', joaktiv: 'Joaktive' }
export const eshteMenaxhere = (u) => u && (u.roli === 'admin' || u.roli === 'kryesore')

// Emri i aplikacionit (para se të hysh). Pas hyrjes shfaqet emri i studios tënde.
export const EMRI_APP = 'Studio Termine'
