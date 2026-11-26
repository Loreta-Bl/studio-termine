import { useMemo, useState } from 'react'
import { DITET, KATEGORITE, MUAJT, euro, formatoDaten, ditaJaves, iso, ngaIso } from '../api'
import Ikona from './Ikona'
import DitaOrari from './DitaOrari'
import TerminKarte from './TerminKarte'

function ditaFillestare(terminet) {
  const sot = iso(new Date())
  const ardhshme = terminet.find((t) => t.data >= sot && t.statusi !== 'anuluar')
  return ardhshme ? ardhshme.data : sot
}

export default function Kalendari({ terminet, stafi, cil, onShto, onHap, onPaguaj }) {
  const [zgjedhur, setZgjedhur] = useState(() => ditaFillestare(terminet))
  const [muaji, setMuaji] = useState(() => {
    const d = ngaIso(ditaFillestare(terminet))
    return new Date(d.getFullYear(), d.getMonth(), 1)
  })
  const [pamja, setPamja] = useState('stafi') // stafi | lista

  const sipasDites = useMemo(() => {
    const m = {}
    for (const t of terminet) if (t.statusi !== 'anuluar') (m[t.data] ||= []).push(t)
    return m
  }, [terminet])

  const qelizat = useMemo(() => {
    const v = muaji.getFullYear()
    const m = muaji.getMonth()
    const zh = (new Date(v, m, 1).getDay() + 6) % 7
    const q = Array(zh).fill(null)
    for (let d = 1; d <= new Date(v, m + 1, 0).getDate(); d++) q.push(new Date(v, m, d))
    return q
  }, [muaji])

  const nrStafit = Math.max(1, stafi.filter((s) => s.aktive).length)
  const sot = iso(new Date())
  const levize = (n) => setMuaji((m) => new Date(m.getFullYear(), m.getMonth() + n, 1))
  const ndryshoDiten = (n) => {
    const d = ngaIso(zgjedhur)
    d.setDate(d.getDate() + n)
    setZgjedhur(iso(d))
    setMuaji(new Date(d.getFullYear(), d.getMonth(), 1))
  }
  const teDites = sipasDites[zgjedhur] || []

  return (
    <div className="kalendari">
      <section className="karte muaji">
        <div className="muaji-koka">
          <button className="btn ikone" onClick={() => levize(-1)} aria-label="Muaji i kaluar"><Ikona emri="majtas" /></button>
          <h2>
            {MUAJT[muaji.getMonth()]}{' '}
            <select
              className="zgjedh-vitin"
              value={muaji.getFullYear()}
              onChange={(e) => setMuaji(new Date(Number(e.target.value), muaji.getMonth(), 1))}
              aria-label="Viti"
            >
              {Array.from({ length: 8 }, (_, i) => new Date().getFullYear() - 1 + i).map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </h2>
          <button className="btn ikone" onClick={() => levize(1)} aria-label="Muaji tjetër"><Ikona emri="djathtas" /></button>
        </div>
        <div className="vera">
          {[5, 6, 7, 8].map((m) => (
            <button key={m} className={`chip ${muaji.getMonth() === m ? 'aktiv' : ''}`} onClick={() => setMuaji(new Date(muaji.getFullYear(), m, 1))}>
              {MUAJT[m].slice(0, 3)}
            </button>
          ))}
        </div>
        <div className="rrjeta">
          {DITET.map((d) => <div key={d} className="dita-emri">{d}</div>)}
          {qelizat.map((d, i) => {
            if (!d) return <div key={`b${i}`} />
            const k = iso(d)
            const lista = sipasDites[k] || []
            const minutat = lista.reduce((a, t) => a + t.kohezgjatja, 0)
            const ngarkesa = Math.min(1, minutat / (nrStafit * 8 * 60))
            const kaNuse = lista.some((t) => t.kategoria === 'nuse')
            return (
              <button
                key={k}
                className={`qeliza ${k === sot ? 'sot' : ''} ${k === zgjedhur ? 'zgjedhur' : ''} ${k < sot ? 'kaluar' : ''}`}
                onClick={() => setZgjedhur(k)}
                onDoubleClick={() => onShto(k)}
              >
                <span className="nr">{d.getDate()}</span>
                {kaNuse && <Ikona emri="kurore" madhesia={11} className="q-kurore" />}
                {lista.length > 0 && (
                  <>
                    <span className="q-pikat">
                      {lista.slice(0, 3).map((t) => <i key={t.id} style={{ background: KATEGORITE[t.kategoria]?.ngjyra }} />)}
                    </span>
                    <span className="q-ngarkesa"><i style={{ width: `${Math.max(12, ngarkesa * 100)}%` }} className={ngarkesa > 0.75 ? 'plot' : ''} /></span>
                  </>
                )}
              </button>
            )
          })}
        </div>
        <div className="legjenda">
          {Object.entries(KATEGORITE).map(([k, v]) => <span key={k}><i style={{ background: v.ngjyra }} /> {v.emri}</span>)}
        </div>
      </section>

      <section className="karte dita">
        <div className="dita-koka">
          <div className="dita-nav">
            <button className="btn ikone" onClick={() => ndryshoDiten(-1)} aria-label="Dita e kaluar"><Ikona emri="majtas" /></button>
            <div>
              <span className="mbititull">{ditaJaves(zgjedhur)}{zgjedhur === sot ? ' · Sot' : ''}</span>
              <h2>{formatoDaten(zgjedhur)}</h2>
            </div>
            <button className="btn ikone" onClick={() => ndryshoDiten(1)} aria-label="Dita tjetër"><Ikona emri="djathtas" /></button>
          </div>
          <div className="dita-djathtas">
            <span className="ndihme">{teDites.length ? `${teDites.length} termine · ${euro(teDites.reduce((a, t) => a + t.cmimi, 0))}` : 'Ditë e lirë'}</span>
            <div className="segment vogel">
              <button className={pamja === 'stafi' ? 'aktiv' : ''} onClick={() => setPamja('stafi')}>Sipas stafit</button>
              <button className={pamja === 'lista' ? 'aktiv' : ''} onClick={() => setPamja('lista')}>Lista</button>
            </div>
            <button className="btn kryesor vogel" onClick={() => onShto(zgjedhur)}><Ikona emri="plus" madhesia={14} /> Shto</button>
          </div>
        </div>
        {pamja === 'stafi' ? (
          <DitaOrari data={zgjedhur} terminet={terminet} stafi={stafi} cil={cil} onHap={onHap} onShto={onShto} />
        ) : teDites.length === 0 ? (
          <div className="bosh">
            <Ikona emri="kalendari" madhesia={32} />
            <p>Asnjë termin më {formatoDaten(zgjedhur)}.</p>
            <button className="btn dyte" onClick={() => onShto(zgjedhur)}>Shto termin</button>
          </div>
        ) : (
          <ul className="orari">{teDites.map((t) => <TerminKarte key={t.id} t={t} onHap={onHap} onPaguaj={onPaguaj} />)}</ul>
        )}
      </section>
    </div>
  )
}
