import { useEffect, useRef } from 'react'
import { KATEGORITE, minuta } from '../api'
import { Avatar } from './Ikona'

const PX_ORE = 56 // lartësia e një ore në piksel

// Pamja e ditës: një kolonë për çdo anëtar të stafit, nga ora e hapjes deri në mbyllje
export default function DitaOrari({ data, terminet, stafi, cil, onHap, onShto }) {
  const hapja = Math.floor(minuta(cil.ora_hapjes) / 60)
  const mbyllja = Math.ceil(minuta(cil.ora_mbylljes) / 60)
  const oret = Array.from({ length: mbyllja - hapja }, (_, i) => hapja + i)
  const aktive = stafi.filter((s) => s.aktive || terminet.some((t) => t.stafi_id === s.id))
  const teDites = terminet.filter((t) => t.data === data && t.statusi !== 'anuluar')
  const paStaf = teDites.filter((t) => !aktive.some((s) => s.id === t.stafi_id))
  const kolonat = paStaf.length ? [...aktive, { id: null, emri: 'Pa caktuar', ngjyra: '#999' }] : aktive
  const scrollRef = useRef(null)

  // Hape te termini i parë i ditës (ose ora 8)
  useEffect(() => {
    const iPari = teDites.reduce((m, t) => Math.min(m, minuta(t.ora)), 8 * 60)
    if (scrollRef.current) scrollRef.current.scrollTop = Math.max(0, ((iPari - hapja * 60) / 60) * PX_ORE - 20)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data])

  const kliko = (s, e) => {
    if (!s.id) return
    const rect = e.currentTarget.getBoundingClientRect()
    const min = hapja * 60 + Math.floor(((e.clientY - rect.top) / PX_ORE) * 2) * 30
    onShto(data, { stafi_id: s.id, ora: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}` })
  }

  return (
    <div className="dita-orari">
      <div className="do-koka" style={{ gridTemplateColumns: `48px repeat(${kolonat.length}, minmax(120px, 1fr))` }}>
        <span />
        {kolonat.map((s) => {
          const n = teDites.filter((t) => t.stafi_id === s.id).length
          return (
            <div key={s.id ?? 'x'} className="do-staf">
              <Avatar staf={s} madhesia={28} />
              <div>
                <strong>{s.emri}</strong>
                <small>{n ? `${n} termine` : 'E lirë'}</small>
              </div>
            </div>
          )
        })}
      </div>
      <div className="do-trupi" ref={scrollRef}>
        <div className="do-rrjeta" style={{ gridTemplateColumns: `48px repeat(${kolonat.length}, minmax(120px, 1fr))`, height: oret.length * PX_ORE }}>
          <div className="do-oret">
            {oret.map((h) => (
              <span key={h} style={{ top: (h - hapja) * PX_ORE }}>{String(h).padStart(2, '0')}:00</span>
            ))}
          </div>
          {kolonat.map((s) => (
            <div key={s.id ?? 'x'} className="do-kolona" onClick={(e) => kliko(s, e)} title={s.id ? 'Kliko për termin të ri' : ''}>
              {oret.map((h) => <span key={h} className={`do-vija ${h < minuta(cil.ora_hershme) / 60 ? 'hershme' : ''}`} style={{ top: (h - hapja) * PX_ORE }} />)}
              {teDites
                .filter((t) => t.stafi_id === s.id || (!s.id && !aktive.some((a) => a.id === t.stafi_id)))
                .map((t) => {
                  const top = ((minuta(t.ora) - hapja * 60) / 60) * PX_ORE
                  const h = Math.max((t.kohezgjatja / 60) * PX_ORE - 3, 22)
                  return (
                    <button
                      key={t.id}
                      className={`do-blloku ${t.statusi}`}
                      style={{ top, height: h, '--ngjyra': KATEGORITE[t.kategoria]?.ngjyra }}
                      onClick={(e) => { e.stopPropagation(); onHap(t) }}
                    >
                      <b>{t.ora} {t.klienti}</b>
                      {h > 36 && <small>{t.sherbimi}{t.persona > 1 ? ` · ${t.persona}p` : ''}</small>}
                    </button>
                  )
                })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
