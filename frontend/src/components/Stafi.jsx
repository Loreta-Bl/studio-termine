import { useState } from 'react'
import { api, KATEGORITE, ROLET, cmimiBaze, euro } from '../api'
import Ikona, { Avatar } from './Ikona'

const NGJYRAT = ['#9c2f5a', '#b8915a', '#5b7f95', '#7a5c99', '#3f8073', '#c0603a', '#46505e']
const bosh = { emri: '', roli: 'punetore', telefoni: '', ngjyra: NGJYRAT[1], aktive: true, pershkrimi: '', cmimet: {} }

// Kthen çmimet e personit në formë të redaktueshme: { [sherbimi_id]: { cmimi: '' | number, kryen: bool } }
function cmimetPerForme(staf, sherbimet) {
  const m = {}
  for (const s of sherbimet) {
    const x = staf.cmimet?.[s.id]
    m[s.id] = { cmimi: x?.cmimi ?? '', kryen: x?.kryen !== false }
  }
  return m
}

export default function Stafi({ stafi, sherbimet, rifresko, trego }) {
  const [f, setF] = useState(null)
  const [skeda, setSkeda] = useState('profili') // profili | cmimet

  const hap = (s) => {
    setSkeda('profili')
    setF({ ...bosh, ...s, telefoni: s.telefoni || '', pershkrimi: s.pershkrimi || '', cm: cmimetPerForme(s, sherbimet) })
  }

  const vendosCmim = (sid, ndryshim) => setF((p) => ({ ...p, cm: { ...p.cm, [sid]: { ...p.cm[sid], ...ndryshim } } }))

  const ruaj = async (e) => {
    e.preventDefault()
    const trupi = {
      emri: f.emri, roli: f.roli, telefoni: f.telefoni || null, ngjyra: f.ngjyra, foto: null,
      aktive: f.aktive, pershkrimi: f.pershkrimi.trim() || null,
    }
    try {
      const r = f.id ? await api.ndryshoStaf(f.id, trupi) : await api.shtoStaf(trupi)
      const id = f.id || r.id
      await api.ruajCmimetStafit(
        id,
        sherbimet.map((s) => ({
          sherbimi_id: s.id,
          cmimi: f.cm[s.id].cmimi === '' ? null : Number(f.cm[s.id].cmimi),
          kryen: f.cm[s.id].kryen,
        }))
      )
      trego(f.id ? `${f.emri} u ruajt` : `${f.emri} u shtua në staf`)
      setF(null)
      rifresko()
    } catch (err) {
      trego(err.message, 'gabim')
    }
  }

  const fshi = async () => {
    if (!confirm(`Ta heq ${f.emri} nga stafi?`)) return
    const r = await api.fshiStaf(f.id)
    trego(r.mesazhi)
    setF(null)
    rifresko()
  }

  const aktive = stafi.filter((s) => s.aktive)
  const joaktive = stafi.filter((s) => !s.aktive)
  const sa = (s) => sherbimet.filter((x) => s.cmimet?.[x.id]?.kryen !== false).length
  const meCmimTeVetin = (s) => Object.values(s.cmimet || {}).filter((x) => x.cmimi != null).length

  return (
    <div className="stafi-faqe">
      <div className="info-kuti">
        <Ikona emri="stafi" madhesia={20} />
        <p>
          Sa më shumë staf aktiv, aq më shumë kliente merr <b>në të njëjtën kohë</b>. Kur të gjitha janë të zëna, ai orar del <b>i zënë</b>.
          Kliko një person për të shkruar <b>për çka vlen</b>, cilat shërbime i bën dhe <b>çmimin e saj</b> për secilin.
        </p>
      </div>

      <div className="stafi-grid">
        {aktive.map((s) => (
          <button key={s.id} className="staf-karte" onClick={() => hap(s)}>
            <div className="sk-koka" style={{ '--ngjyra': s.ngjyra }}>
              <Avatar staf={s} madhesia={72} />
              {s.roli === 'kryesore' && <span className="sk-kurore"><Ikona emri="kurore" madhesia={14} /></span>}
            </div>
            <strong>{s.emri}</strong>
            <span className={`rol ${s.roli}`}>{ROLET[s.roli]}</span>
            <p className={`sk-pershkrim ${s.pershkrimi ? '' : 'bosh'}`}>
              {s.pershkrimi || 'Shto për çka vlen…'}
            </p>
            <span className="sk-sherbime">
              {sa(s)} / {sherbimet.length} shërbime{meCmimTeVetin(s) ? ` · ${meCmimTeVetin(s)} me çmim të vetin` : ''}
            </span>
            <div className="sk-stat">
              <div><b>{s.sot}</b><small>sot</small></div>
              <div><b>{s.te_ardhshme}</b><small>të ardhshme</small></div>
              <div><b>{euro(s.te_ardhura)}</b><small>gjithsej</small></div>
            </div>
          </button>
        ))}
        <button className="staf-karte shto" onClick={() => hap({ ...bosh, ngjyra: NGJYRAT[stafi.length % NGJYRAT.length] })}>
          <span className="sk-plus"><Ikona emri="plus" madhesia={28} /></span>
          <strong>Shto anëtare</strong>
          <small>Punëtore ose artiste kryesore</small>
        </button>
      </div>

      {joaktive.length > 0 && (
        <>
          <h3 className="ndares">Joaktive</h3>
          <div className="joaktive">
            {joaktive.map((s) => (
              <button key={s.id} className="staf-chip" onClick={() => hap(s)}>
                <Avatar staf={s} madhesia={24} /> {s.emri}
              </button>
            ))}
          </div>
        </>
      )}

      {f && (
        <div className="modal-sfond" onMouseDown={(e) => e.target === e.currentTarget && setF(null)}>
          <form className="modal" onSubmit={ruaj}>
            <div className="modal-koka">
              <div className="kd-koka">
                <Avatar staf={f.emri ? f : { ...f, emri: '?' }} madhesia={52} />
                <div>
                  <span className="mbititull">{ROLET[f.roli]}</span>
                  <h2>{f.id ? f.emri : 'Anëtare e re'}</h2>
                </div>
              </div>
              <button type="button" className="btn ikone" onClick={() => setF(null)} aria-label="Mbyll"><Ikona emri="x" /></button>
            </div>

            <div className="segment skedat">
              <button type="button" className={skeda === 'profili' ? 'aktiv' : ''} onClick={() => setSkeda('profili')}>Profili</button>
              <button type="button" className={skeda === 'cmimet' ? 'aktiv' : ''} onClick={() => setSkeda('cmimet')}>Shërbimet & çmimet</button>
            </div>

            {skeda === 'profili' ? (
              <div className="fushat">
                <label className="plot">Emri
                  <input value={f.emri} onChange={(e) => setF({ ...f, emri: e.target.value })} required minLength={2} autoFocus />
                </label>
                <label>Roli
                  <select value={f.roli} onChange={(e) => setF({ ...f, roli: e.target.value })}>
                    <option value="kryesore">Artiste kryesore</option>
                    <option value="punetore">Punëtore</option>
                  </select>
                </label>
                <label>Telefoni
                  <input type="tel" value={f.telefoni} onChange={(e) => setF({ ...f, telefoni: e.target.value })} />
                </label>
                <label className="plot">Për çka vlen / specialitetet
                  <textarea
                    rows={3}
                    maxLength={600}
                    value={f.pershkrimi}
                    onChange={(e) => setF({ ...f, pershkrimi: e.target.value })}
                    placeholder="p.sh. E fortë në flokë nuse dhe kurora, smokey eyes, make-up natyral, punon shpejt me grupe…"
                  />
                </label>
                <div className="plot">
                  <span className="etiketa-fushe">Ngjyra në kalendar</span>
                  <div className="ngjyrat">
                    {NGJYRAT.map((n) => (
                      <button type="button" key={n} className={f.ngjyra === n ? 'zgjedhur' : ''} style={{ background: n }} onClick={() => setF({ ...f, ngjyra: n })} aria-label={n} />
                    ))}
                  </div>
                </div>
                <label className="check plot">
                  <input type="checkbox" checked={f.aktive} onChange={(e) => setF({ ...f, aktive: e.target.checked })} />
                  Aktive (merr termine)
                </label>
              </div>
            ) : (
              <div className="cmimet-stafit">
                <p className="ndihme">
                  Hiq shenjën te shërbimet që {f.emri || 'ajo'} nuk i bën. Shkruaj çmimin e saj, ose lëre bosh për çmimin bazë
                  ({f.roli === 'kryesore' ? 'i kryesores' : 'i punëtoreve'}).
                </p>
                {Object.entries(KATEGORITE).map(([k, v]) => {
                  const lista = sherbimet.filter((s) => s.kategoria === k)
                  if (!lista.length) return null
                  return (
                    <div key={k} className="cs-grupi">
                      <span className="cs-kategoria"><i style={{ background: v.ngjyra }} /> {v.emri}</span>
                      {lista.map((s) => {
                        const x = f.cm[s.id]
                        return (
                          <div key={s.id} className={`cs-rresht ${x.kryen ? '' : 'jo'}`}>
                            <label className="check">
                              <input type="checkbox" checked={x.kryen} onChange={(e) => vendosCmim(s.id, { kryen: e.target.checked })} />
                              <span>{s.emri}</span>
                            </label>
                            <div className="cs-cmimi">
                              <input
                                type="number" min={0} step="1" inputMode="decimal"
                                value={x.cmimi}
                                disabled={!x.kryen}
                                placeholder={String(cmimiBaze(s, f.roli))}
                                onChange={(e) => vendosCmim(s.id, { cmimi: e.target.value })}
                                aria-label={`Çmimi për ${s.emri}`}
                              />
                              <span>€</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}

            <div className="modal-fund">
              {f.id && <button type="button" className="btn rrezik" onClick={fshi}>Hiq</button>}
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
