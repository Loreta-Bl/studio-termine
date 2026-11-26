import { useState } from 'react'
import { api, ruajToken, EMRI_APP } from '../api'
import Ikona from './Ikona'

// Faqja e hyrjes: Hyr · Regjistrohu · Harrova fjalëkalimin (kërko kodin → vendos fjalëkalim të ri)
export default function Hyrja({ onHyrje }) {
  const [menyra, setMenyra] = useState('hyr') // hyr | regjistrohu | harrova | kodi
  const [f, setF] = useState({
    emri: '', email: '', fjalekalimi: '', perserit: '', kodi: '',
    lloji: 'krijo', emri_studios: '', kodi_studios: '', roli: 'admin', punoj_me_kliente: false,
  })
  const [shfaq, setShfaq] = useState(false)
  const [gabim, setGabim] = useState(null)
  const [info, setInfo] = useState(null)
  const [duke, setDuke] = useState(false)

  const ndrysho = (k) => (e) => {
    setGabim(null)
    setF((p) => ({ ...p, [k]: e.target.value }))
  }
  const shko = (m) => {
    setMenyra(m)
    setGabim(null)
    setInfo(null)
    setF((p) => ({ ...p, fjalekalimi: '', perserit: '', kodi: '' }))
  }

  const dergo = async (e) => {
    e.preventDefault()
    setGabim(null)
    if ((menyra === 'regjistrohu' || menyra === 'kodi') && f.fjalekalimi !== f.perserit) {
      return setGabim('Fjalëkalimet nuk përputhen')
    }
    setDuke(true)
    try {
      if (menyra === 'hyr') {
        const r = await api.hyr({ email: f.email, fjalekalimi: f.fjalekalimi })
        ruajToken(r.token)
        onHyrje(r.perdoruesi)
      } else if (menyra === 'regjistrohu') {
        const krijo = f.lloji === 'krijo'
        const r = await api.regjistrohu({
          emri: f.emri, email: f.email, fjalekalimi: f.fjalekalimi, menyra: f.lloji, roli: f.roli,
          emri_studios: krijo ? f.emri_studios : null,
          kodi_studios: krijo ? null : f.kodi_studios,
          punoj_me_kliente: krijo && f.roli === 'admin' && f.punoj_me_kliente,
        })
        if (r.token) {
          ruajToken(r.token)
          onHyrje(r.perdoruesi)
        } else {
          shko('hyr')
          setInfo(r.mesazhi)
        }
      } else if (menyra === 'harrova') {
        const r = await api.harrova(f.email)
        setMenyra('kodi')
        setInfo(r.mesazhi)
      } else if (menyra === 'kodi') {
        const r = await api.rivendos({ email: f.email, kodi: f.kodi.trim(), fjalekalimi: f.fjalekalimi })
        shko('hyr')
        setInfo(r.mesazhi)
      }
    } catch (err) {
      setGabim(err.message)
    } finally {
      setDuke(false)
    }
  }

  const titujt = {
    hyr: ['Mirë se erdhe', 'Hyr në llogarinë tënde'],
    regjistrohu: ['Krijo llogari', f.lloji === 'krijo' ? 'Studio e re' : 'Bashkohu me studion tënde'],
    harrova: ['Harrove fjalëkalimin?', 'Të krijojmë një kod 6-shifror'],
    kodi: ['Fjalëkalim i ri', 'Shkruaj kodin dhe fjalëkalimin e ri'],
  }
  const fushaFjalekalimi = (k, etiketa, autoComplete) => (
    <label>
      {etiketa}
      <span className="fusha-ikone">
        <Ikona emri="dry" madhesia={16} />
        <input
          type={shfaq ? 'text' : 'password'}
          value={f[k]}
          onChange={ndrysho(k)}
          required
          minLength={menyra === 'hyr' ? 1 : 8}
          autoComplete={autoComplete}
        />
        {k === 'fjalekalimi' && (
          <button type="button" className="syri" onClick={() => setShfaq(!shfaq)} aria-label={shfaq ? 'Fshih fjalëkalimin' : 'Shfaq fjalëkalimin'}>
            <Ikona emri="syri" madhesia={16} />
          </button>
        )}
      </span>
    </label>
  )

  return (
    <div className="hyrja">
      <aside className="hyrja-marka">
        <div className="hm-dekor" aria-hidden="true" />
        <div className="marka">
          <span className="marka-shenja">{EMRI_APP[0]}</span>
          <div><strong>{EMRI_APP}</strong><small>Make-up · Flokë · Nuse</small></div>
        </div>
        <div className="hm-tekst">
          <h2>Terminet e sallonit, <em>në një vend.</em></h2>
          <ul>
            <li><Ikona emri="kalendari" madhesia={16} /> Kalendari i stafit nga 04:00 deri në mbrëmje</li>
            <li><Ikona emri="kurore" madhesia={16} /> Nuset, shoqërueset dhe grupet</li>
            <li><Ikona emri="dry" madhesia={16} /> Secila punëtore sheh vetëm terminet e veta</li>
            <li><Ikona emri="paneli" madhesia={16} /> Çdo studio me emrin dhe të dhënat e veta</li>
          </ul>
        </div>
        <small className="hm-fund">© {new Date().getFullYear()} {EMRI_APP}</small>
      </aside>

      <main className="hyrja-forma">
        <form className="hf-karta" onSubmit={dergo}>
          <span className="mbititull">{titujt[menyra][1]}</span>
          <h1>{titujt[menyra][0]}</h1>

          {info && <div className="info-slot"><Ikona emri="check" madhesia={14} /> {info}</div>}

          {menyra === 'regjistrohu' && (
            <>
              <div className="zgjedh-llojin">
                <button type="button" className={f.lloji === 'krijo' ? 'zgjedhur' : ''}
                  onClick={() => setF((p) => ({ ...p, lloji: 'krijo', roli: 'admin' }))}>
                  <Ikona emri="paneli" madhesia={18} />
                  <strong>Krijo studion time</strong>
                  <small>Je pronarja – hap studion në aplikacion</small>
                </button>
                <button type="button" className={f.lloji === 'bashkohu' ? 'zgjedhur' : ''}
                  onClick={() => setF((p) => ({ ...p, lloji: 'bashkohu', roli: 'punetore' }))}>
                  <Ikona emri="klientet" madhesia={18} />
                  <strong>Bashkohu me një studio</strong>
                  <small>Punon në një studio që e ka aplikacionin</small>
                </button>
              </div>

              {f.lloji === 'krijo' ? (
                <label>
                  Emri i studios
                  <span className="fusha-ikone">
                    <Ikona emri="paneli" madhesia={16} />
                    <input value={f.emri_studios} onChange={ndrysho('emri_studios')} required minLength={2} maxLength={80} placeholder="p.sh. Studio Loreta" />
                  </span>
                </label>
              ) : (
                <label>
                  Kodi i studios
                  <span className="fusha-ikone">
                    <Ikona emri="celes" madhesia={16} />
                    <input value={f.kodi_studios} onChange={(e) => setF((p) => ({ ...p, kodi_studios: e.target.value.toUpperCase() }))}
                      required minLength={6} maxLength={6} placeholder="p.sh. 2ZZEF4" className="kodi" autoCapitalize="characters" />
                  </span>
                  <small className="ndihme">Ta jep administratorja e studios (e gjen te faqja Përdoruesit).</small>
                </label>
              )}

              <div className="fushe-rolet">
                <span className="etiketa-fushe">Çka je në studio?</span>
                {(f.lloji === 'krijo'
                  ? [
                      ['admin', 'Administratore', 'Menaxhon studion, stafin, çmimet dhe llogaritë.'],
                      ['kryesore', 'Artiste kryesore', 'Punon me kliente dhe menaxhon gjithçka në studio.'],
                    ]
                  : [
                      ['punetore', 'Punëtore', 'Sheh dhe shton vetëm terminet e tua, klientet e tua dhe statistikat e tua.'],
                      ['kryesore', 'Artiste kryesore', 'Sheh dhe menaxhon gjithë studion (pas aprovimit).'],
                    ]
                ).map(([k, emri, pershkrim]) => (
                  <button type="button" key={k} className={`rol-opsion ${f.roli === k ? 'zgjedhur' : ''}`}
                    onClick={() => setF((p) => ({ ...p, roli: k }))}>
                    <span className="rol-pika" />
                    <span><strong>{emri}</strong><small>{pershkrim}</small></span>
                  </button>
                ))}
                {f.lloji === 'krijo' && f.roli === 'admin' && (
                  <label className="check">
                    <input type="checkbox" checked={f.punoj_me_kliente} onChange={(e) => setF((p) => ({ ...p, punoj_me_kliente: e.target.checked }))} />
                    Punoj edhe vetë me kliente (më shto në staf)
                  </label>
                )}
              </div>
            </>
          )}

          {menyra === 'regjistrohu' && (
            <label>
              Emri dhe mbiemri
              <span className="fusha-ikone">
                <Ikona emri="profili" madhesia={16} />
                <input value={f.emri} onChange={ndrysho('emri')} required minLength={2} autoComplete="name" />
              </span>
            </label>
          )}

          <label>
            Email
            <span className="fusha-ikone">
              <Ikona emri="email" madhesia={16} />
              <input
                type="email"
                value={f.email}
                onChange={ndrysho('email')}
                required
                autoComplete="email"
                readOnly={menyra === 'kodi'}
                autoFocus={menyra !== 'kodi'}
              />
            </span>
          </label>

          {menyra === 'kodi' && (
            <label>
              Kodi 6-shifror
              <span className="fusha-ikone">
                <Ikona emri="celes" madhesia={16} />
                <input
                  value={f.kodi}
                  onChange={ndrysho('kodi')}
                  required
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  placeholder="000000"
                  className="kodi"
                  autoComplete="one-time-code"
                  autoFocus
                />
              </span>
            </label>
          )}

          {menyra !== 'harrova' &&
            fushaFjalekalimi('fjalekalimi', menyra === 'kodi' ? 'Fjalëkalimi i ri' : 'Fjalëkalimi', menyra === 'hyr' ? 'current-password' : 'new-password')}
          {(menyra === 'regjistrohu' || menyra === 'kodi') && fushaFjalekalimi('perserit', 'Përsërit fjalëkalimin', 'new-password')}
          {(menyra === 'regjistrohu' || menyra === 'kodi') && <small className="ndihme">Të paktën 8 karaktere.</small>}

          {menyra === 'hyr' && (
            <button type="button" className="lidhje djathtas" onClick={() => shko('harrova')}>Harrove fjalëkalimin?</button>
          )}

          {gabim && <div className="gabim-hyrje">{gabim}</div>}

          <button type="submit" className="btn kryesor plot" disabled={duke}>
            {duke ? 'Një moment…' : {
              hyr: 'Hyr',
              regjistrohu: f.lloji === 'krijo' ? 'Krijo studion' : 'Dërgo kërkesën',
              harrova: 'Merr kodin',
              kodi: 'Ruaj fjalëkalimin',
            }[menyra]}
          </button>

          {menyra === 'harrova' && (
            <>
              <p className="ndihme qender">
                Kodi dërgohet me email (nëse salloni e ka të konfiguruar), ose ta jep administratorja e sallonit.
              </p>
              <button
                type="button"
                className="btn dyte plot"
                onClick={() => {
                  if (!f.email.includes('@')) return setGabim('Shkruaj fillimisht email-in')
                  setGabim(null)
                  setInfo(null)
                  setMenyra('kodi')
                }}
              >
                <Ikona emri="celes" madhesia={15} /> Kam një kod nga administratorja
              </button>
            </>
          )}
          {menyra === 'kodi' && (
            <button type="button" className="lidhje" onClick={() => setMenyra('harrova')}>Nuk e more kodin? Kërko përsëri</button>
          )}

          <div className="hf-ndares" />
          {menyra === 'hyr' ? (
            <p className="qender">S’ke llogari? <button type="button" className="lidhje" onClick={() => shko('regjistrohu')}>Regjistrohu</button></p>
          ) : (
            <p className="qender"><button type="button" className="lidhje" onClick={() => shko('hyr')}>← Kthehu te hyrja</button></p>
          )}
          {menyra === 'regjistrohu' && f.lloji === 'bashkohu' && (
            <p className="ndihme qender">Pas regjistrimit, administratorja e studios e aprovon llogarinë tënde.</p>
          )}
        </form>
      </main>
    </div>
  )
}
