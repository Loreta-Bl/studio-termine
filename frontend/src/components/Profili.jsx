import { useState } from 'react'
import { api, ROLET_LLOGARIE } from '../api'
import Ikona, { Avatar } from './Ikona'

export default function Profili({ une, stafi, rifresko, trego }) {
  const staf = stafi.find((s) => s.id === une.stafi_id)
  const [pr, setPr] = useState({ telefoni: staf?.telefoni || '', pershkrimi: staf?.pershkrimi || '' })
  const [fj, setFj] = useState({ i_vjetri: '', i_riu: '', perserit: '' })

  const ruajProfilin = async (e) => {
    e.preventDefault()
    try {
      await api.ruajProfilin({ telefoni: pr.telefoni || null, pershkrimi: pr.pershkrimi.trim() || null })
      trego('Profili u ruajt')
      rifresko()
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  const ndryshoFj = async (e) => {
    e.preventDefault()
    if (fj.i_riu !== fj.perserit) return trego('Fjalëkalimet e reja nuk përputhen', 'gabim')
    try {
      await api.ndryshoFjalekalimin({ i_vjetri: fj.i_vjetri, i_riu: fj.i_riu })
      setFj({ i_vjetri: '', i_riu: '', perserit: '' })
      trego('Fjalëkalimi u ndryshua')
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  return (
    <div className="profili">
      <section className="karte profili-koka">
        <Avatar staf={staf || { emri: une.emri, ngjyra: '#9c2f5a' }} madhesia={64} />
        <div>
          <span className="mbititull">{ROLET_LLOGARIE[une.roli]}</span>
          <h2>{une.emri}</h2>
          <span className="ndihme">{une.email}{staf ? ` · në staf si “${staf.emri}”` : ''}</span>
        </div>
      </section>

      <div className="paneli-grid">
        {staf ? (
          <form className="karte" onSubmit={ruajProfilin}>
            <h3><Ikona emri="stafi" madhesia={18} /> Profili im në staf</h3>
            <div className="fushat">
              <label className="plot">Telefoni
                <input type="tel" value={pr.telefoni} onChange={(e) => setPr({ ...pr, telefoni: e.target.value })} />
              </label>
              <label className="plot">Për çka vlej / specialitetet e mia
                <textarea rows={4} maxLength={600} value={pr.pershkrimi} onChange={(e) => setPr({ ...pr, pershkrimi: e.target.value })}
                  placeholder="p.sh. Flokë nuse, smokey eyes, make-up natyral…" />
              </label>
            </div>
            <div className="modal-fund"><span className="hapesire" /><button className="btn kryesor">Ruaj profilin</button></div>
          </form>
        ) : (
          <section className="karte">
            <h3><Ikona emri="stafi" madhesia={18} /> Profili në staf</h3>
            <p className="ndihme">Llogaria jote nuk është e lidhur me asnjë person nga stafi. Mund ta lidhësh te faqja Përdoruesit.</p>
          </section>
        )}

        <form className="karte" onSubmit={ndryshoFj}>
          <h3><Ikona emri="dry" madhesia={18} /> Ndrysho fjalëkalimin</h3>
          <div className="fushat">
            <label className="plot">Fjalëkalimi i tanishëm
              <input type="password" value={fj.i_vjetri} onChange={(e) => setFj({ ...fj, i_vjetri: e.target.value })} required autoComplete="current-password" />
            </label>
            <label>Fjalëkalimi i ri
              <input type="password" value={fj.i_riu} onChange={(e) => setFj({ ...fj, i_riu: e.target.value })} required minLength={8} autoComplete="new-password" />
            </label>
            <label>Përsërite
              <input type="password" value={fj.perserit} onChange={(e) => setFj({ ...fj, perserit: e.target.value })} required minLength={8} autoComplete="new-password" />
            </label>
          </div>
          <div className="modal-fund"><span className="hapesire" /><button className="btn kryesor">Ndrysho</button></div>
        </form>
      </div>
    </div>
  )
}
