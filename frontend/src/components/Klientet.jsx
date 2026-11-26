import { useEffect, useState } from 'react'
import { api, euro, formatoDaten, inicialet } from '../api'
import Ikona from './Ikona'
import TerminKarte from './TerminKarte'

export default function Klientet({ terminet, onHap, onPaguaj, onShto }) {
  const [klientet, setKlientet] = useState([])
  const [kerko, setKerko] = useState('')
  const [zgjedhur, setZgjedhur] = useState(null)

  useEffect(() => {
    api.klientet().then(setKlientet).catch(() => setKlientet([]))
  }, [terminet])

  const q = kerko.trim().toLowerCase()
  const lista = klientet.filter((k) => !q || k.emri.toLowerCase().includes(q) || (k.telefoni || '').includes(q))
  const aktive = klientet.find((k) => k.celesi === zgjedhur)

  return (
    <div className="klientet">
      <section className="karte">
        <div className="filtrat">
          <div className="kerko">
            <Ikona emri="kerko" madhesia={16} />
            <input placeholder="Kërko klienten…" value={kerko} onChange={(e) => setKerko(e.target.value)} />
          </div>
          <span className="ndihme">{klientet.length} kliente</span>
        </div>
        <ul className="klient-lista">
          {lista.map((k) => (
            <li key={k.celesi} className={k.celesi === zgjedhur ? 'zgjedhur' : ''} onClick={() => setZgjedhur(k.celesi)}>
              <span className="avatar klient">{inicialet(k.emri)}</span>
              <div className="k-info">
                <strong>{k.emri} {k.nuse && <Ikona emri="kurore" madhesia={12} className="ar" />}</strong>
                <small>{k.telefoni || 'pa telefon'} · {k.termine} termine</small>
              </div>
              <div className="k-shuma">
                <strong>{euro(k.shpenzuar)}</strong>
                {k.borxh > 0 && <small className="borxh">−{euro(k.borxh)}</small>}
              </div>
            </li>
          ))}
          {lista.length === 0 && <p className="ndihme">Asnjë kliente.</p>}
        </ul>
      </section>

      <section className="karte klient-detaje">
        {!aktive ? (
          <div className="bosh"><Ikona emri="klientet" madhesia={32} /><p>Zgjidh një kliente për të parë historikun.</p></div>
        ) : (
          <>
            <div className="karte-koka">
              <div className="kd-koka">
                <span className="avatar klient madh">{inicialet(aktive.emri)}</span>
                <div>
                  <h3>{aktive.emri}</h3>
                  {aktive.telefoni && <a className="tel-link" href={`tel:${aktive.telefoni}`}><Ikona emri="telefon" madhesia={12} /> {aktive.telefoni}</a>}
                </div>
              </div>
              <button className="btn kryesor vogel" onClick={() => onShto(null, { klient: aktive })}><Ikona emri="plus" madhesia={14} /> Termin</button>
            </div>
            <div className="mini-stats">
              <div><span>Gjithsej</span><strong>{euro(aktive.shpenzuar)}</strong></div>
              <div><span>Termine</span><strong>{aktive.termine}</strong></div>
              <div><span>I radhës</span><strong>{aktive.i_ardhshmi ? formatoDaten(aktive.i_ardhshmi, false) : '—'}</strong></div>
            </div>
            <ul className="orari">
              {aktive.historiku.map((t) => <TerminKarte key={t.id} t={t} onHap={onHap} onPaguaj={onPaguaj} meDate />)}
            </ul>
          </>
        )}
      </section>
    </div>
  )
}
