import { useEffect, useMemo, useState } from 'react'
import { api, KATEGORITE, ROLET, euro } from '../api'
import Ikona, { Avatar } from './Ikona'

export default function Statistikat({ terminet, stafi }) {
  const vitet = useMemo(() => {
    const s = new Set(terminet.map((t) => Number(t.data.slice(0, 4))))
    // Gjithmonë: viti aktual dhe 5 vitet e ardhshme (2027, 2028, …)
    const tani = new Date().getFullYear()
    for (let v = tani; v <= tani + 5; v++) s.add(v)
    return [...s].sort()
  }, [terminet])
  const [viti, setViti] = useState(null)
  const [st, setSt] = useState(null)
  const vitiMeTermine = Math.max(...terminet.map((t) => Number(t.data.slice(0, 4))), new Date().getFullYear())
  const vitiAktiv = viti ?? vitiMeTermine

  useEffect(() => {
    api.statistikat(vitiAktiv).then(setSt).catch(() => setSt(null))
  }, [vitiAktiv, terminet])

  if (!st) return <section className="karte"><p className="ndihme">Duke ngarkuar…</p></section>

  const maxMuaj = Math.max(1, ...Object.values(st.sipas_muajit).map((m) => m.te_ardhura))
  const totKat = Math.max(1, Object.values(st.sipas_kategorise).reduce((a, k) => a + k.te_ardhura, 0))
  const totStaf = Math.max(1, Object.values(st.sipas_stafit).reduce((a, k) => a + k.te_ardhura, 0))

  return (
    <div className="statistikat">
      <div className="stat-koka">
        <div>
          <span className="mbititull">Qershor – Shtator</span>
          <h2>Sezoni i verës {vitiAktiv}</h2>
        </div>
        <select value={vitiAktiv} onChange={(e) => setViti(Number(e.target.value))}>
          {vitet.map((v) => <option key={v} value={v}>{v}</option>)}
        </select>
      </div>

      <div className="kpi-rresht">
        <div className="kpi"><span className="kpi-ikona gjelber"><Ikona emri="euro" /></span><div><small>Të ardhura</small><strong>{euro(st.te_ardhura_totale)}</strong><em>{st.gjithsej_termine} termine</em></div></div>
        <div className="kpi"><span className="kpi-ikona ar"><Ikona emri="kurore" /></span><div><small>Nuse</small><strong>{st.nuse}</strong><em>{st.anuluar} të anuluara</em></div></div>
        <div className="kpi"><span className="kpi-ikona"><Ikona emri="check" /></span><div><small>Kapar i marrë</small><strong>{euro(st.kapari_marre)}</strong><em>paguar paraprakisht</em></div></div>
        <div className="kpi"><span className="kpi-ikona portokalli"><Ikona emri="agim" /></span><div><small>Nga shtesa e hershme</small><strong>{euro(st.shtesa_hershme)}</strong><em>për arkëtim: {euro(st.per_tu_paguar)}</em></div></div>
      </div>

      <div className="paneli-grid">
        <section className="karte">
          <h3>Të ardhurat sipas muajit</h3>
          <div className="shtylla">
            {Object.entries(st.sipas_muajit).map(([m, v]) => (
              <div key={m} className="shtylle">
                <span className="vlera">{euro(v.te_ardhura)}</span>
                <div className="bar" style={{ height: `${(v.te_ardhura / maxMuaj) * 170}px` }} />
                <span className="etik">{m}</span>
                <small>{v.termine} termine</small>
              </div>
            ))}
          </div>
        </section>

        <section className="karte">
          <h3>Sipas stafit</h3>
          {Object.keys(st.sipas_stafit).length === 0 && <p className="ndihme">Ende pa të dhëna.</p>}
          <ul className="kat-lista">
            {Object.entries(st.sipas_stafit).map(([emri, v]) => {
              const s = stafi.find((x) => x.emri === emri)
              return (
                <li key={emri}>
                  <div className="kat-rresht">
                    <span className="tk-stafi"><Avatar staf={s || { emri, ngjyra: v.ngjyra }} madhesia={26} /> <span><b>{emri}</b><small className="nen">{ROLET[v.roli] || ''}</small></span></span>
                    <span>{v.termine} · <b>{euro(v.te_ardhura)}</b></span>
                  </div>
                  <div className="progres"><div style={{ width: `${(v.te_ardhura / totStaf) * 100}%`, background: v.ngjyra || '#999' }} /></div>
                </li>
              )
            })}
          </ul>

          <h3 className="ndares">Sipas kategorisë</h3>
          <ul className="kat-lista">
            {Object.entries(st.sipas_kategorise).map(([k, v]) => (
              <li key={k}>
                <div className="kat-rresht">
                  <span><i className="pika" style={{ background: KATEGORITE[k]?.ngjyra }} /> {KATEGORITE[k]?.emri || k}</span>
                  <span>{v.termine} · <b>{euro(v.te_ardhura)}</b></span>
                </div>
                <div className="progres"><div style={{ width: `${(v.te_ardhura / totKat) * 100}%`, background: KATEGORITE[k]?.ngjyra }} /></div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
