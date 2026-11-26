import { useCallback, useEffect, useState } from 'react'
import { api, euro, iso, merrToken, ruajToken, eshteMenaxhere, ROLET_LLOGARIE } from './api'
import Ikona, { Avatar } from './components/Ikona'
import Hyrja from './components/Hyrja'
import Paneli from './components/Paneli'
import Kalendari from './components/Kalendari'
import ListaTermineve from './components/ListaTermineve'
import Klientet from './components/Klientet'
import FormaTermini from './components/FormaTermini'
import Statistikat from './components/Statistikat'
import Sherbimet from './components/Sherbimet'
import Stafi from './components/Stafi'
import Cilesimet from './components/Cilesimet'
import Perdoruesit from './components/Perdoruesit'
import Profili from './components/Profili'

const FAQET = {
  paneli: 'Paneli',
  kalendari: 'Kalendari',
  terminet: 'Terminet',
  klientet: 'Klientet',
  stafi: 'Stafi',
  sherbimet: 'Shërbimet',
  statistikat: 'Sezoni',
  perdoruesit: 'Përdoruesit',
  cilesimet: 'Cilësimet',
  profili: 'Profili im',
}
// Kryesorja & administratorja shohin gjithçka; punëtorja vetëm pjesët e veta
const FAQET_MENAXHERE = ['paneli', 'kalendari', 'terminet', 'klientet', 'stafi', 'sherbimet', 'statistikat', 'perdoruesit', 'cilesimet', 'profili']
const FAQET_PUNETORE = ['paneli', 'kalendari', 'terminet', 'klientet', 'statistikat', 'profili']

function lexo(k, def) {
  try { return localStorage.getItem(k) || def } catch { return def }
}
function shkruaj(k, v) {
  try { localStorage.setItem(k, v) } catch { /* pa rëndësi */ }
}

export default function App() {
  const [une, setUne] = useState(undefined) // undefined = duke kontrolluar, null = jo i kyçur
  const [faqja, setFaqja] = useState(() => lexo('faqja', 'paneli'))
  const [tema, setTema] = useState(() => lexo('tema', 'auto'))
  const [sherbimet, setSherbimet] = useState([])
  const [terminet, setTerminet] = useState([])
  const [stafi, setStafi] = useState([])
  const [cil, setCil] = useState(null)
  const [forma, setForma] = useState(null)
  const [njoftim, setNjoftim] = useState(null)
  const [gabimLidhje, setGabimLidhje] = useState(false)
  const [gabimLeje, setGabimLeje] = useState(null)
  const [menuMobile, setMenuMobile] = useState(false)

  const menaxhere = eshteMenaxhere(une)
  const faqetE = menaxhere ? FAQET_MENAXHERE : FAQET_PUNETORE
  const faqjaAktive = faqetE.includes(faqja) ? faqja : 'paneli'

  // ---- Sesioni
  useEffect(() => {
    if (!merrToken()) return setUne(null)
    api.une().then(setUne).catch(() => setUne(null))
  }, [])

  useEffect(() => {
    const dil = () => {
      setUne(null)
      setTerminet([])
      setStafi([])
      setCil(null)
      setForma(null)
    }
    window.addEventListener('glamour:dil', dil)
    return () => window.removeEventListener('glamour:dil', dil)
  }, [])

  const dil = async () => {
    try { await api.dil() } catch { /* sesioni mund të ketë skaduar */ }
    ruajToken(null)
    window.dispatchEvent(new Event('glamour:dil'))
  }

  const rifresko = useCallback(async () => {
    try {
      const [s, t, st, c] = await Promise.all([api.sherbimet(), api.terminet(), api.stafi(), api.cilesimet()])
      setSherbimet(s)
      setTerminet(t)
      setStafi(st)
      setCil(c)
      setGabimLidhje(false)
      setGabimLeje(null)
    } catch (err) {
      if (err.status === 403) {
        setGabimLeje(err.message)
        try { setCil(await api.cilesimet()) } catch { /* bosh */ }
      } else if (err.status !== 401) {
        setGabimLidhje(true)
      }
    }
  }, [])

  useEffect(() => { if (une) rifresko() }, [une, rifresko])

  useEffect(() => {
    if (tema === 'auto') document.documentElement.removeAttribute('data-theme')
    else document.documentElement.setAttribute('data-theme', tema)
    shkruaj('tema', tema)
  }, [tema])

  const emriStudios = cil?.emri_salonit || une?.studio?.emri || ''
  useEffect(() => {
    document.title = emriStudios || 'Studio Termine'
  }, [emriStudios])

  const shko = (k) => {
    setFaqja(k)
    shkruaj('faqja', k)
    setMenuMobile(false)
    window.scrollTo({ top: 0 })
  }

  const trego = useCallback((tekst, lloji = 'ok') => {
    setNjoftim({ tekst, lloji, id: Date.now() })
    setTimeout(() => setNjoftim((n) => (n && Date.now() - n.id > 3000 ? null : n)), 3600)
  }, [])

  const paguaj = async (t) => {
    await api.paguaj(t.id)
    trego(`${t.klienti} pagoi ${euro(t.mbetja)}`)
    rifresko()
  }

  const ngarkoDemo = async () => {
    const r = await api.demo()
    trego(r.shtuar ? `U shtuan ${r.shtuar} termine shembull` : r.mesazhi)
    rifresko()
  }

  const temaTjeter = { auto: 'light', light: 'dark', dark: 'auto' }
  const temaIkona = { auto: 'diell', light: 'diell', dark: 'hena' }
  const butoniTemes = (
    <button className="btn-tema" onClick={() => setTema(temaTjeter[tema])}>
      <Ikona emri={temaIkona[tema]} madhesia={16} />
      {tema === 'auto' ? 'Tema automatike' : tema === 'light' ? 'Tema e çelët' : 'Tema e errët'}
    </button>
  )

  if (une === undefined) return <div className="bosh ngarkim-faqe"><p>Duke ngarkuar…</p></div>
  if (une === null) {
    return (
      <>
        <Hyrja onHyrje={(u) => { setUne(u); trego(`Mirë se erdhe, ${u.emri.split(' ')[0]}!`) }} />
        {njoftim && <div key={njoftim.id} className={`njoftim ${njoftim.lloji}`}><Ikona emri="check" madhesia={16} />{njoftim.tekst}</div>}
      </>
    )
  }

  const hap = (termin) => setForma({ termin })
  const shto = (data, ekstra = {}) => setForma({ data: data || iso(new Date()), ...ekstra })
  const props = { terminet, stafi, sherbimet, cil, une, menaxhere, onHap: hap, onPaguaj: paguaj, onShto: shto, rifresko, trego }
  const stafiIm = stafi.find((s) => s.id === une.stafi_id)
  const mobile = menaxhere ? ['paneli', 'kalendari', 'klientet', 'stafi'] : ['paneli', 'kalendari', 'terminet', 'profili']
  const gati = cil && !gabimLeje

  return (
    <div className="shell">
      <aside className={`anesore ${menuMobile ? 'hapur' : ''}`}>
        <div className="marka">
          <span className="marka-shenja">{(emriStudios[0] || 'S').toUpperCase()}</span>
          <div>
            <strong>{emriStudios}</strong>
            <small>Make-up · Flokë · Nuse</small>
          </div>
        </div>
        <nav className="navigimi">
          {faqetE.map((k) => (
            <button key={k} className={faqjaAktive === k ? 'aktiv' : ''} onClick={() => shko(k)}>
              <Ikona emri={k} />
              <span>{FAQET[k]}</span>
            </button>
          ))}
        </nav>
        <div className="anesore-fund">
          <div className="une-chip">
            <Avatar staf={stafiIm || { emri: une.emri, ngjyra: '#b8915a' }} madhesia={34} />
            <div>
              <strong>{une.emri}</strong>
              <small>{ROLET_LLOGARIE[une.roli]}</small>
            </div>
            <button className="btn-dil" onClick={dil} title="Dil nga llogaria" aria-label="Dil nga llogaria">
              <Ikona emri="dil" madhesia={17} />
            </button>
          </div>
          {butoniTemes}
        </div>
      </aside>
      {menuMobile && <div className="perdja" onClick={() => setMenuMobile(false)} />}

      <div className="permbajtja">
        <header className="shiriti">
          <button className="btn-menu" onClick={() => setMenuMobile(true)} aria-label="Menyja">
            <span /><span /><span />
          </button>
          <h1>{FAQET[faqjaAktive]}</h1>
          {gati && (
            <button className="btn kryesor" onClick={() => shto()}>
              <Ikona emri="plus" madhesia={16} /> <span className="fsheh-mobile">Termin i ri</span>
            </button>
          )}
        </header>

        {gabimLidhje && (
          <div className="banner paralajm">
            Nuk lidhet me serverin. Nis backend-in: <code>uvicorn main:app --reload --port 8000</code>
          </div>
        )}
        {gabimLeje && (
          <div className="banner paralajm"><Ikona emri="dry" madhesia={16} /> {gabimLeje}</div>
        )}
        {menaxhere && gati && terminet.length === 0 && (
          <div className="banner">
            Ende s'ke asnjë termin.
            <button className="btn dyte vogel" onClick={ngarkoDemo}>Ngarko termine shembull</button>
          </div>
        )}

        <main key={faqjaAktive} className="faqe">
          {!cil && !gabimLidhje && !gabimLeje && <div className="bosh"><p>Duke ngarkuar…</p></div>}
          {gati && faqjaAktive === 'paneli' && <Paneli {...props} />}
          {gati && faqjaAktive === 'kalendari' && <Kalendari {...props} />}
          {gati && faqjaAktive === 'terminet' && <ListaTermineve {...props} />}
          {gati && faqjaAktive === 'klientet' && <Klientet {...props} />}
          {gati && faqjaAktive === 'stafi' && <Stafi {...props} />}
          {gati && faqjaAktive === 'sherbimet' && <Sherbimet {...props} />}
          {gati && faqjaAktive === 'statistikat' && <Statistikat {...props} />}
          {gati && faqjaAktive === 'perdoruesit' && (
            <Perdoruesit {...props} onKodiRi={(kodi) => setUne((u) => ({ ...u, studio: { ...u.studio, kodi } }))} />
          )}
          {gati && faqjaAktive === 'cilesimet' && (
            <Cilesimet {...props} onRuajtur={(c) => { setCil(c); setUne((u) => ({ ...u, studio: { ...u.studio, emri: c.emri_salonit } })) }} />
          )}
          {(gati || gabimLeje) && faqjaAktive === 'profili' && <Profili {...props} />}
        </main>
      </div>

      <nav className="nav-poshte">
        {mobile.map((k) => (
          <button key={k} className={faqjaAktive === k ? 'aktiv' : ''} onClick={() => shko(k)}>
            <Ikona emri={k} />
            <span>{FAQET[k]}</span>
          </button>
        ))}
        <button onClick={() => setMenuMobile(true)}>
          <Ikona emri="terminet" />
          <span>Më shumë</span>
        </button>
      </nav>

      {forma && cil && (
        <FormaTermini
          sherbimet={sherbimet}
          stafi={stafi}
          cil={cil}
          menaxhere={menaxhere}
          termin={forma.termin}
          dataFillestare={forma.data}
          klientFillestar={forma.klient}
          stafiFillestar={menaxhere ? forma.stafi_id : une.stafi_id}
          oraFillestare={forma.ora}
          onMbyll={() => setForma(null)}
          onRuajtur={(mesazh) => {
            setForma(null)
            trego(mesazh)
            rifresko()
          }}
        />
      )}

      {njoftim && (
        <div key={njoftim.id} className={`njoftim ${njoftim.lloji}`}>
          <Ikona emri={njoftim.lloji === 'gabim' ? 'x' : 'check'} madhesia={16} />
          {njoftim.tekst}
        </div>
      )}
    </div>
  )
}
