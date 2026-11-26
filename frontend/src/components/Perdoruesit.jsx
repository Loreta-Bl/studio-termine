import { useCallback, useEffect, useState } from 'react'
import { api, ROLET_LLOGARIE, STATUSET_LLOGARIE, inicialet } from '../api'
import Ikona from './Ikona'

export default function Perdoruesit({ stafi, une, trego, onKodiRi }) {
  const [lista, setLista] = useState([])
  const [ndryshime, setNdryshime] = useState({})
  const [kodi, setKodi] = useState(null) // { emri, email, kodi, telefoni }

  const ngarko = useCallback(() => api.perdoruesit().then(setLista).catch((e) => trego(e.message, 'gabim')), [trego])
  useEffect(() => { ngarko() }, [ngarko])

  // Për kërkesat në pritje, si parazgjedhje krijohet profil i ri në staf me emrin e saj
  const vlera = (u) => ({
    roli: u.roli, statusi: u.statusi, stafi_id: u.stafi_id ?? (u.statusi === 'ne_pritje' ? -1 : null), ...ndryshime[u.id],
  })
  const vendos = (u, k, v) => setNdryshime((p) => ({ ...p, [u.id]: { ...vlera(u), [k]: v } }))

  const ruaj = async (u, mbishkruaj = {}) => {
    const d = { ...vlera(u), ...mbishkruaj }
    try {
      await api.ndryshoPerdoruesin(u.id, { ...d, stafi_id: d.stafi_id ? Number(d.stafi_id) : null })
      if (u.id === une.id) window.location.reload() // roli im ndryshoi → rifresko menytë
      setNdryshime((p) => { const n = { ...p }; delete n[u.id]; return n })
      trego(mbishkruaj.statusi === 'aktiv' && u.statusi === 'ne_pritje' ? `${u.emri} u aprovua` : 'U ruajt')
      ngarko()
    } catch (e) {
      trego(e.message, 'gabim')
    }
  }

  const gjeneroKodin = async (u) => {
    try {
      const r = await api.kodiPerdoruesit(u.id)
      const st = stafi.find((s) => s.id === u.stafi_id)
      setKodi({ emri: u.emri, ...r, telefoni: st?.telefoni })
      ngarko()
    } catch (e) {
      trego(e.message, 'gabim')
    }
  }

  const fshi = async (u) => {
    if (!confirm(`Ta fshij llogarinë e ${u.emri} (${u.email})? Terminet nuk fshihen.`)) return
    try {
      await api.fshiPerdoruesin(u.id)
      trego('Llogaria u fshi')
      ngarko()
    } catch (e) {
      trego(e.message, 'gabim')
    }
  }

  const kopjo = async (t) => {
    try { await navigator.clipboard.writeText(t); trego('U kopjua') } catch { trego('Kopjoje me dorë', 'gabim') }
  }

  const nePritje = lista.filter((u) => u.statusi === 'ne_pritje')
  const tjeret = lista.filter((u) => u.statusi !== 'ne_pritje')
  const linkWa = (k) => {
    if (!k.telefoni) return null
    let nr = k.telefoni.replace(/[^\d+]/g, '')
    if (nr.startsWith('0') && !nr.startsWith('00')) nr = '+383' + nr.slice(1)
    nr = nr.replace(/^00/, '').replace('+', '')
    const msg = `Përshëndetje ${k.emri.split(' ')[0]}! Kodi për fjalëkalimin e ri është: ${k.kodi} (vlen ${k.vlen_minuta} minuta). Hap aplikacionin → "Harrove fjalëkalimin?" → shkruaj email-in → "Kam një kod nga administratorja".`
    return `whatsapp://send?phone=${nr}&text=${encodeURIComponent(msg)}`
  }

  const kodiStudios = une.studio?.kodi
  const kodRi = async () => {
    if (!confirm('Të krijohet kod i ri? Kodi i vjetër nuk do të vlejë më për regjistrime të reja.')) return
    try {
      const r = await api.kodiRiStudios()
      onKodiRi?.(r.kodi)
      trego('U krijua kod i ri')
    } catch (e) {
      trego(e.message, 'gabim')
    }
  }
  const ftesaWa = `whatsapp://send?text=${encodeURIComponent(
    `Përshëndetje! Regjistrohu te aplikacioni i studios “${une.studio?.emri}”: zgjidh “Bashkohu me një studio” dhe shkruaj kodin ${kodiStudios}.`
  )}`

  const rreshtProps = (u) => ({
    u, v: vlera(u), ndryshuar: !!ndryshime[u.id], une, stafi, vendos, ruaj, gjeneroKodin, fshi,
  })

  return (
    <div className="perdoruesit">
      <div className="info-kuti">
        <Ikona emri="dry" madhesia={20} />
        <p>
          <b>Administratorja</b> dhe <b>kryesorja</b> shohin dhe ndryshojnë gjithçka. Çdo <b>punëtore</b> sheh vetëm terminet,
          klientet dhe statistikat e veta – prandaj lidhe llogarinë e saj me profilin e saj te stafi.
        </p>
      </div>

      {kodiStudios && (
        <section className="karte kodi-studios">
          <div>
            <span className="mbititull">Kodi i studios “{une.studio?.emri}”</span>
            <strong className="kodi-vlera">{kodiStudios}</strong>
            <small className="ndihme">Jepjau punëtoreve: në regjistrim zgjedhin “Bashkohu me një studio” dhe shkruajnë këtë kod.</small>
          </div>
          <div className="rresht-veprime">
            <button className="btn dyte vogel" onClick={() => kopjo(kodiStudios)}><Ikona emri="kopjo" madhesia={14} /> Kopjo</button>
            <a className="btn wa vogel" href={ftesaWa}>Dërgo ftesë</a>
            <button className="btn dyte vogel" onClick={kodRi} title="Krijo kod të ri">Kod i ri</button>
          </div>
        </section>
      )}

      {nePritje.length > 0 && (
        <section className="karte">
          <div className="karte-koka"><h3>Presin aprovimin <span className="numer">{nePritje.length}</span></h3></div>
          <ul className="perd-lista">{nePritje.map((u) => <Rreshti key={u.id} {...rreshtProps(u)} />)}</ul>
        </section>
      )}

      <section className="karte">
        <div className="karte-koka"><h3>Llogaritë</h3><span className="ndihme">{tjeret.length} llogari</span></div>
        <ul className="perd-lista">{tjeret.map((u) => <Rreshti key={u.id} {...rreshtProps(u)} />)}</ul>
      </section>

      {kodi && (
        <div className="modal-sfond" onMouseDown={(e) => e.target === e.currentTarget && setKodi(null)}>
          <div className="modal vogel" role="dialog" aria-label="Kodi i rivendosjes">
            <div className="modal-koka">
              <h2>Kodi për {kodi.emri}</h2>
              <button className="btn ikone" onClick={() => setKodi(null)} aria-label="Mbyll"><Ikona emri="x" /></button>
            </div>
            <div className="kodi-madh">{kodi.kodi}</div>
            <p className="ndihme qender">
              Vlen {kodi.vlen_minuta} minuta. {kodi.emri.split(' ')[0]} hap aplikacionin → <b>“Harrove fjalëkalimin?”</b> → shkruan
              email-in <b>{kodi.email}</b> → <b>“Kam një kod nga administratorja”</b> → shkruan këtë kod dhe fjalëkalimin e ri.
            </p>
            <div className="modal-fund">
              <button className="btn dyte" onClick={() => kopjo(kodi.kodi)}><Ikona emri="kopjo" madhesia={14} /> Kopjo</button>
              <span className="hapesire" />
              {linkWa(kodi) && <a className="btn wa" href={linkWa(kodi)}>Dërgoja në WhatsApp</a>}
              <button className="btn kryesor" onClick={() => setKodi(null)}>Mbyll</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Rreshti({ u, v, ndryshuar, une, stafi, vendos, ruaj, gjeneroKodin, fshi }) {
  const vetja = u.id === une.id
  const mundAdmin = une.roli === 'admin' || une.pronare
  const kycur = !vetja && !!u.pronare // pronarja e studios ndryshohet vetëm nga vetja
  const rolet = Object.entries(ROLET_LLOGARIE).filter(([k]) =>
    vetja ? k !== 'punetore' : k !== 'admin' || mundAdmin || u.roli === 'admin'
  )
  return (
    <li className={`perd-rresht ${u.statusi}`}>
      <span className="avatar klient">{inicialet(u.emri)}</span>
      <div className="perd-info">
        <strong>
          {u.emri} {vetja && <small className="etiketa-vogel">Ti</small>}
          {!!u.pronare && <small className="etiketa-vogel pronare">Pronare</small>}
        </strong>
        <small>{u.email}</small>
        {u.statusi === 'ne_pritje' && (
          <span className="kerkese-kodi kerkon">Kërkon të jetë: {ROLET_LLOGARIE[u.roli]}</span>
        )}
        {u.kerkoi_kod && (
          <span className="kerkese-kodi"><Ikona emri="celes" madhesia={12} /> Ka kërkuar fjalëkalim të ri</span>
        )}
      </div>
      <div className="perd-kontrollet">
        <label>Roli
          <select value={v.roli} onChange={(e) => vendos(u, 'roli', e.target.value)} disabled={kycur}>
            {rolet.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
        </label>
        <label>Lidhur me stafin
          <select value={v.stafi_id ?? ''} onChange={(e) => vendos(u, 'stafi_id', e.target.value === '' ? null : Number(e.target.value))} disabled={kycur}>
            <option value="">— asnjë —</option>
            <option value={-1}>+ Krijo profil të ri ({u.emri.split(' ')[0]})</option>
            {stafi.map((s) => <option key={s.id} value={s.id}>{s.emri}</option>)}
          </select>
        </label>
        {u.statusi !== 'ne_pritje' && (
          <label>Statusi
            <select value={v.statusi} onChange={(e) => vendos(u, 'statusi', e.target.value)} disabled={vetja || kycur}>
              {Object.entries(STATUSET_LLOGARIE).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </label>
        )}
      </div>
      <div className="perd-veprime">
        {u.statusi === 'ne_pritje' ? (
          <>
            <button className="btn kryesor vogel" onClick={() => ruaj(u, { statusi: 'aktiv' })}><Ikona emri="check" madhesia={14} /> Aprovo</button>
            <button className="btn rrezik vogel" onClick={() => fshi(u)}>Refuzo</button>
          </>
        ) : (
          <>
            {ndryshuar && <button className="btn kryesor vogel" onClick={() => ruaj(u)}>Ruaj</button>}
            {!vetja && !kycur && <button className="btn dyte vogel" onClick={() => gjeneroKodin(u)} title="Krijo kod për fjalëkalim të ri"><Ikona emri="celes" madhesia={14} /> Kod</button>}
            {!vetja && !kycur && <button className="btn-fshi" onClick={() => fshi(u)} aria-label={`Fshi ${u.emri}`}><Ikona emri="fshi" madhesia={15} /></button>}
          </>
        )}
      </div>
    </li>
  )
}
