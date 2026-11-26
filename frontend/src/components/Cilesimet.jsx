import { useState } from 'react'
import { api, euro } from '../api'
import Ikona from './Ikona'

export default function Cilesimet({ cil, trego, onRuajtur }) {
  const [f, setF] = useState(cil)
  if (!f) return null

  const ruaj = async (e) => {
    e.preventDefault()
    try {
      const r = await api.ruajCilesimet({
        ...f, shtesa_hershme: Number(f.shtesa_hershme), hapi_minuta: Number(f.hapi_minuta), foto_kopertine: '',
      })
      onRuajtur(r)
      trego('Cilësimet u ruajtën')
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  return (
    <form className="karte cilesimet" onSubmit={ruaj}>
      <section>
        <h3>Studioja</h3>
        <div className="fushat">
          <label className="plot">Emri i studios (shfaqet kudo në aplikacion)
            <input value={f.emri_salonit} onChange={(e) => setF({ ...f, emri_salonit: e.target.value })} required minLength={2} />
          </label>
        </div>
      </section>

      <section>
        <h3>Orari i punës</h3>
        <p className="ndihme">Gjatë verës nuset fillojnë herët, ndaj orari mund të nisë që nga ora 04:00.</p>
        <div className="fushat">
          <label>Hapet në
            <input type="time" value={f.ora_hapjes} onChange={(e) => setF({ ...f, ora_hapjes: e.target.value })} required />
          </label>
          <label>Mbyllet në
            <input type="time" value={f.ora_mbylljes} onChange={(e) => setF({ ...f, ora_mbylljes: e.target.value })} required />
          </label>
          <label>Oraret çdo
            <select value={f.hapi_minuta} onChange={(e) => setF({ ...f, hapi_minuta: e.target.value })}>
              <option value="15">15 minuta</option>
              <option value="30">30 minuta</option>
              <option value="60">60 minuta</option>
            </select>
          </label>
        </div>
      </section>

      <section>
        <h3><Ikona emri="agim" madhesia={18} /> Shtesa për orë të hershme</h3>
        <p className="ndihme">
          Shumë artiste marrin një shtesë kur duhet të fillojnë shumë herët. Ajo shtohet automatikisht për çdo person.
        </p>
        <div className="fushat">
          <label>Para orës
            <input type="time" value={f.ora_hershme} onChange={(e) => setF({ ...f, ora_hershme: e.target.value })} required />
          </label>
          <label>Shtesa për person (€)
            <input type="number" min={0} step="1" value={f.shtesa_hershme} onChange={(e) => setF({ ...f, shtesa_hershme: e.target.value })} />
          </label>
        </div>
        <p className="ndihme">
          Shembull: një nuse në 05:00 paguan +{euro(f.shtesa_hershme)}; 4 shoqëruese +{euro(f.shtesa_hershme * 4)}.
        </p>
      </section>

      <div className="modal-fund">
        <span className="hapesire" />
        <button className="btn kryesor" type="submit">Ruaj cilësimet</button>
      </div>
    </form>
  )
}
