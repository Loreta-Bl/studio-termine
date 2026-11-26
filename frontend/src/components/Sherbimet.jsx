import { useState } from 'react'
import { api, KATEGORITE, euro } from '../api'
import Ikona from './Ikona'

const bosh = { emri: '', kategoria: 'rregullt', kohezgjatja: 60, cmimi: 25, cmimi_kryesore: 35, foto: '' }

export default function Sherbimet({ sherbimet, rifresko, trego }) {
  const [f, setF] = useState(null)

  const ruaj = async (e) => {
    e.preventDefault()
    const trupi = {
      emri: f.emri, kategoria: f.kategoria, kohezgjatja: Number(f.kohezgjatja),
      cmimi: Number(f.cmimi), cmimi_kryesore: Number(f.cmimi_kryesore), foto: null,
    }
    try {
      if (f.id) await api.ndryshoSherbim(f.id, trupi)
      else await api.shtoSherbim(trupi)
      trego('Shërbimi u ruajt')
      setF(null)
      rifresko()
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  const fshi = async () => {
    if (!confirm(`Ta fshij "${f.emri}"?`)) return
    try {
      await api.fshiSherbim(f.id)
      setF(null)
      rifresko()
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  return (
    <div className="sherbimet-faqe">
      <div className="info-kuti">
        <Ikona emri="kurore" madhesia={20} />
        <p>
          Këtu janë <b>çmimet bazë</b> (për kryesoren dhe për punëtoret). Çdo punëtore mund të ketë <b>çmimin e vet</b> për
          secilin shërbim – e vendos te faqja <b>Stafi</b>. Kliko një shërbim për ta ndryshuar.
        </p>
      </div>

      {Object.entries(KATEGORITE).map(([k, v]) => {
        const lista = sherbimet.filter((s) => s.kategoria === k)
        if (!lista.length) return null
        return (
          <section key={k} className="kategori-seksion">
            <h3><i style={{ background: v.ngjyra }} /> {v.emri}</h3>
            <div className="sherbim-grid">
              {lista.map((s) => (
                <button key={s.id} className="sherbim-kartela" onClick={() => setF({ ...s, foto: s.foto || '' })}>
                  <span className="sk-koka-ngjyre" style={{ '--ngjyra': v.ngjyra }}>
                    <span className="sk-ikona"><Ikona emri={v.ikona} madhesia={20} /></span>
                    <span className="sk-koha"><Ikona emri="ora" madhesia={12} /> {s.kohezgjatja} min</span>
                  </span>
                  <span className="sk-trupi">
                    <strong>{s.emri}</strong>
                    <span className="sk-cmimet">
                      <span><small>Bazë · punëtore</small><b>{euro(s.cmimi)}</b></span>
                      <span className="kryes"><small><Ikona emri="kurore" madhesia={11} /> Bazë · kryesore</small><b>{euro(s.cmimi_kryesore)}</b></span>
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )
      })}

      <button className="btn dyte" onClick={() => setF(bosh)}><Ikona emri="plus" madhesia={16} /> Shto shërbim</button>

      {f && (
        <div className="modal-sfond" onMouseDown={(e) => e.target === e.currentTarget && setF(null)}>
          <form className="modal vogel" onSubmit={ruaj}>
            <div className="modal-koka">
              <h2>{f.id ? 'Ndrysho shërbimin' : 'Shërbim i ri'}</h2>
              <button type="button" className="btn ikone" onClick={() => setF(null)} aria-label="Mbyll"><Ikona emri="x" /></button>
            </div>
            <div className="fushat">
              <label className="plot">Emri
                <input value={f.emri} onChange={(e) => setF({ ...f, emri: e.target.value })} required minLength={2} />
              </label>
              <label>Kategoria
                <select value={f.kategoria} onChange={(e) => setF({ ...f, kategoria: e.target.value })}>
                  {Object.entries(KATEGORITE).map(([k, v]) => <option key={k} value={k}>{v.emri}</option>)}
                </select>
              </label>
              <label>Kohëzgjatja për person (min)
                <input type="number" min={5} max={600} step={5} value={f.kohezgjatja} onChange={(e) => setF({ ...f, kohezgjatja: e.target.value })} />
              </label>
              <label>Çmimi bazë – punëtore (€)
                <input type="number" min={0} step="1" value={f.cmimi} onChange={(e) => setF({ ...f, cmimi: e.target.value })} />
              </label>
              <label>Çmimi bazë – kryesore (€)
                <input type="number" min={0} step="1" value={f.cmimi_kryesore} onChange={(e) => setF({ ...f, cmimi_kryesore: e.target.value })} />
              </label>
            </div>
            <div className="modal-fund">
              {f.id && <button type="button" className="btn rrezik" onClick={fshi}>Fshi</button>}
              <span className="hapesire" />
              <button type="button" className="btn dyte" onClick={() => setF(null)}>Anulo</button>
              <button type="submit" className="btn kryesor">Ruaj</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
