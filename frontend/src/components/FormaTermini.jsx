import { useEffect, useState } from 'react'
import { api, KATEGORITE, ROLET, STATUSET, VENDET, euro, formatoDaten, ditaJaves, linkWhatsApp, minuta, cmimiIStafit, eKryen } from '../api'
import Ikona, { Avatar, IkonaWhatsApp } from './Ikona'

const PJESET_E_DITES = [
  ['agim', 'Agim', 'agim', 0, 7 * 60],
  ['paradite', 'Paradite', 'diell', 7 * 60, 12 * 60],
  ['pasdite', 'Pasdite', 'diell', 12 * 60, 17 * 60],
  ['mbremje', 'Mbrëmje', 'hena', 17 * 60, 24 * 60],
]

export default function FormaTermini({
  sherbimet, stafi, cil, menaxhere = true, termin, dataFillestare, klientFillestar, stafiFillestar, oraFillestare, onMbyll, onRuajtur,
}) {
  const [f, setF] = useState(() =>
    termin
      ? {
          sherbimi_id: termin.sherbimi_id, persona: termin.persona, niveli: termin.niveli || 'kushdo',
          stafi_id: termin.stafi_id || null, ndaj_grupin: false, data: termin.data, ora: termin.ora,
          klienti: termin.klienti, telefoni: termin.telefoni || '', vendi: termin.vendi, adresa: termin.adresa || '',
          shenime: termin.shenime || '', kapari: termin.kapari, statusi: termin.statusi, cmimiManual: termin.cmimi,
        }
      : {
          sherbimi_id: null, persona: 1, niveli: 'kushdo', stafi_id: stafiFillestar || null, ndaj_grupin: true,
          data: dataFillestare, ora: oraFillestare || null, klienti: klientFillestar?.emri || '',
          telefoni: klientFillestar?.telefoni || '', vendi: 'salon', adresa: '', shenime: '', kapari: 0,
          statusi: 'konfirmuar', cmimiManual: null,
        }
  )
  const [oraret, setOraret] = useState([])
  const [dukeNgarkuar, setDukeNgarkuar] = useState(false)
  const [gabim, setGabim] = useState(null)
  const [alternativa, setAlternativa] = useState([])
  const [perplasje, setPerplasje] = useState(false)
  const [dukeRuajtur, setDukeRuajtur] = useState(false)
  const [kategoria, setKategoria] = useState(() =>
    termin ? sherbimet.find((s) => s.id === termin.sherbimi_id)?.kategoria || 'nuse' : 'nuse'
  )

  const sherbimi = sherbimet.find((s) => s.id === f.sherbimi_id)
  const aktive = stafi.filter((s) => s.aktive || s.id === f.stafi_id)


  // Ndryshimet që ndikojnë çmimin e kthejnë çmimin në automatik
  const vendos = (k, v, rillogarit = false) => {
    setGabim(null)
    setPerplasje(false)
    setAlternativa([])
    setF((p) => ({ ...p, [k]: v, ...(rillogarit ? { cmimiManual: null } : {}) }))
  }

  useEffect(() => {
    const tast = (e) => e.key === 'Escape' && onMbyll()
    window.addEventListener('keydown', tast)
    return () => window.removeEventListener('keydown', tast)
  }, [onMbyll])

  useEffect(() => {
    if (!f.sherbimi_id || !f.data) return setOraret([])
    setDukeNgarkuar(true)
    api
      .oraret({
        data: f.data, sherbimi_id: f.sherbimi_id, persona: f.persona, niveli: f.niveli,
        stafi_id: f.stafi_id, ndaj_grupin: f.ndaj_grupin && f.persona > 1 && !f.stafi_id && !termin,
        perjashto_id: termin?.id,
      })
      .then(setOraret)
      .catch(() => setOraret([]))
      .finally(() => setDukeNgarkuar(false))
  }, [f.sherbimi_id, f.data, f.persona, f.niveli, f.stafi_id, f.ndaj_grupin, termin])

  const slot = oraret.find((o) => o.ora === f.ora)
  const shtesaPP = f.ora && minuta(f.ora) < minuta(cil.ora_hershme) ? Number(cil.shtesa_hershme) : 0
  // Çmimi më i ulët i një shërbimi te stafi që e bën
  const ngaCmimi = (sh) => {
    const v = aktive.filter((st) => eKryen(sh, st)).map((st) => cmimiIStafit(sh, st))
    return v.length ? Math.min(...v) : sh.cmimi
  }
  // Çmimi i secilit person për shërbimin e zgjedhur (çmimi i saj × persona + shtesa e hershme)
  const cmimiI = (st) => (sherbimi ? cmimiIStafit(sherbimi, st) * f.persona + shtesaPP * f.persona : 0)
  const qeKryejne = sherbimi ? aktive.filter((st) => eKryen(sherbimi, st)) : aktive
  const brez = (lista) => {
    if (!sherbimi || !lista.length) return null
    const v = lista.map(cmimiI)
    const [a, b] = [Math.min(...v), Math.max(...v)]
    return a === b ? euro(a) : `${euro(a)} – ${euro(b)}`
  }
  const brezKryes = brez(qeKryejne.filter((st) => st.roli === 'kryesore'))
  const brezPunet = brez(qeKryejne.filter((st) => st.roli === 'punetore'))
  const minKushdo = sherbimi && qeKryejne.length ? Math.min(...qeKryejne.map(cmimiI)) : null
  const zgjedhurStaf = aktive.find((st) => st.id === f.stafi_id)
  const cmimiParaprak = zgjedhurStaf
    ? cmimiI(zgjedhurStaf)
    : (() => {
        const l = qeKryejne.filter((st) => f.niveli === 'kushdo' || st.roli === f.niveli)
        return l.length ? Math.min(...l.map(cmimiI)) : 0
      })()

  const cmimiAuto = (slot?.te_lira > 0 && slot?.cmimi) || cmimiParaprak
  const totali = f.cmimiManual ?? cmimiAuto
  const mbetja = Math.max(0, totali - Number(f.kapari || 0))

  const ruaj = async (lejo = false) => {
    if (!f.sherbimi_id) return setGabim('Zgjidh shërbimin (hapi 1)')
    if (!f.ora) return setGabim('Zgjidh orën (hapi 3)')
    if (f.klienti.trim().length < 2) return setGabim('Shkruaj emrin e klientes (hapi 4)')
    setDukeRuajtur(true)
    setGabim(null)
    const trupi = {
      klienti: f.klienti.trim(), telefoni: f.telefoni || null, sherbimi_id: f.sherbimi_id, data: f.data, ora: f.ora,
      niveli: f.niveli, stafi_id: f.stafi_id, ndaj_grupin: !termin && f.ndaj_grupin && f.persona > 1 && !f.stafi_id,
      persona: Number(f.persona), kapari: Number(f.kapari) || 0, vendi: f.vendi,
      adresa: f.vendi === 'salon' ? null : f.adresa || null, shenime: f.shenime || null, statusi: f.statusi,
      cmimi: f.cmimiManual != null ? Number(f.cmimiManual) : null,
    }
    try {
      if (termin) {
        await api.ndryshoTermin(termin.id, trupi, lejo)
        onRuajtur('Termini u përditësua')
      } else {
        const r = await api.shtoTermin(trupi, lejo)
        const kush = [...new Set(r.map((t) => t.stafi_emri))].join(' & ')
        onRuajtur(`Termini për ${f.klienti} u ruajt · ${kush}`)
      }
    } catch (err) {
      setGabim(err.message)
      setAlternativa(err.alternativa || [])
      setPerplasje(err.status === 409)
    } finally {
      setDukeRuajtur(false)
    }
  }

  const fshi = async () => {
    if (!confirm(`Ta fshij terminin e ${termin.klienti}? Ky veprim nuk kthehet.`)) return
    await api.fshiTermin(termin.id)
    onRuajtur('Termini u fshi')
  }

  const lista = sherbimet.filter((s) => s.kategoria === kategoria)
  const zgjedhNivelin = (niveli) => {
    setGabim(null)
    setF((p) => ({ ...p, niveli, stafi_id: null, cmimiManual: null }))
  }
  const zgjedhStafin = (s) => {
    setGabim(null)
    setF((p) => (p.stafi_id === s.id
      ? { ...p, stafi_id: null, cmimiManual: null }
      : { ...p, stafi_id: s.id, niveli: s.roli, cmimiManual: null }))
  }
  const emriKush = slot?.te_lira > 0 && slot.stafi.length
    ? slot.stafi.join(' & ')
    : f.stafi_id
      ? aktive.find((s) => s.id === f.stafi_id)?.emri
      : { kryesore: 'Artistja kryesore', punetore: 'Punëtoret', kushdo: 'Kushdo e lirë' }[f.niveli]

  return (
    <div className="modal-sfond" onMouseDown={(e) => e.target === e.currentTarget && onMbyll()}>
      <div className="rezervim" role="dialog" aria-label={termin ? 'Ndrysho terminin' : 'Termin i ri'}>
        <div className="rezervim-kryesore">
          <div className="modal-koka">
            <div>
              <span className="mbititull">{termin ? 'Ndrysho terminin' : 'Rezervim i ri'}</span>
              <h2>{termin ? termin.klienti : 'Termin i ri'}</h2>
            </div>
            <button className="btn ikone" onClick={onMbyll} aria-label="Mbyll"><Ikona emri="x" /></button>
          </div>

          <section className="hap">
            <h3><span className="nr-hapi">1</span> Shërbimi</h3>
            <div className="segment">
              {Object.entries(KATEGORITE).map(([k, v]) => (
                <button key={k} className={kategoria === k ? 'aktiv' : ''} onClick={() => setKategoria(k)}>{v.emri}</button>
              ))}
            </div>
            <div className="sherbim-zgjedhje">
              {lista.map((s) => (
                <button
                  key={s.id}
                  className={`sherbim-karte ${f.sherbimi_id === s.id ? 'zgjedhur' : ''}`}
                  onClick={() => vendos('sherbimi_id', s.id, true)}
                >
                  <span className="sherbim-ikona" style={{ '--ngjyra': KATEGORITE[s.kategoria]?.ngjyra }}>
                    <Ikona emri={KATEGORITE[s.kategoria]?.ikona || 'stafi'} madhesia={18} />
                  </span>
                  <span className="sherbim-info">
                    <strong>{s.emri}</strong>
                    <small><Ikona emri="ora" madhesia={12} /> {s.kohezgjatja} min</small>
                    <span className="dy-cmime">
                      <span>nga {euro(ngaCmimi(s))}</span>
                    </span>
                  </span>
                  {f.sherbimi_id === s.id && <span className="shenja-check"><Ikona emri="check" madhesia={14} /></span>}
                </button>
              ))}
              {lista.length === 0 && <p className="ndihme">Asnjë shërbim në këtë kategori.</p>}
            </div>
            <div className="rresht-persona">
              <span><Ikona emri="grup" madhesia={16} /> Numri i personave</span>
              <div className="numerues">
                <button onClick={() => vendos('persona', Math.max(1, f.persona - 1), true)} aria-label="Më pak">−</button>
                <span>{f.persona}</span>
                <button onClick={() => vendos('persona', Math.min(30, f.persona + 1), true)} aria-label="Më shumë">+</button>
              </div>
            </div>
          </section>

          {!menaxhere ? (
            <section className="hap">
              <h3><span className="nr-hapi">2</span> Kush e bën</h3>
              {aktive[0] && (
                <div className="staf-opsion zgjedhur vetem">
                  <Avatar staf={aktive[0]} madhesia={38} />
                  <span className="so-info"><strong>{aktive[0].emri}</strong><small>Termini caktohet te ti</small></span>
                  <b className="so-cmimi">{sherbimi ? (eKryen(sherbimi, aktive[0]) ? euro(cmimiI(aktive[0])) : 'Nuk e bën') : ''}</b>
                </div>
              )}
            </section>
          ) : (
          <section className="hap">
            <h3><span className="nr-hapi">2</span> Kush e bën</h3>
            <div className="nivelet">
              <button className={`nivel ${f.niveli === 'kryesore' && !f.stafi_id ? 'zgjedhur' : ''}`} onClick={() => zgjedhNivelin('kryesore')} disabled={sherbimi ? !brezKryes : !aktive.some((st) => st.roli === 'kryesore')}>
                <span className="nivel-ikona premium"><Ikona emri="kurore" /></span>
                <strong>Te artistja kryesore</strong>
                <small>Eksperienca më e madhe</small>
                <b>{brezKryes || '—'}</b>
              </button>
              <button className={`nivel ${f.niveli === 'punetore' && !f.stafi_id ? 'zgjedhur' : ''}`} onClick={() => zgjedhNivelin('punetore')} disabled={sherbimi ? !brezPunet : !aktive.some((st) => st.roli === 'punetore')}>
                <span className="nivel-ikona"><Ikona emri="stafi" /></span>
                <strong>Te punëtoret</strong>
                <small>Çmimi sipas punëtores</small>
                <b>{brezPunet || '—'}</b>
              </button>
              <button className={`nivel ${f.niveli === 'kushdo' && !f.stafi_id ? 'zgjedhur' : ''}`} onClick={() => zgjedhNivelin('kushdo')}>
                <span className="nivel-ikona"><Ikona emri="klientet" /></span>
                <strong>Kushdo e lirë</strong>
                <small>Më shumë orare të lira</small>
                <b>{minKushdo != null ? `nga ${euro(minKushdo)}` : '—'}</b>
              </button>
            </div>
            <span className="ndihme nen-titull">Ose zgjidh personin:</span>
            <div className="stafi-karta">
              {aktive.map((st) => {
                const ben = !sherbimi || eKryen(sherbimi, st)
                return (
                  <button
                    key={st.id}
                    className={`staf-opsion ${f.stafi_id === st.id ? 'zgjedhur' : ''}`}
                    onClick={() => zgjedhStafin(st)}
                    disabled={!ben}
                    title={ben ? st.pershkrimi || '' : `${st.emri} nuk e bën këtë shërbim`}
                  >
                    <Avatar staf={st} madhesia={38} />
                    <span className="so-info">
                      <strong>{st.emri}</strong>
                      <small>{ROLET[st.roli]}</small>
                      {st.pershkrimi && <em>{st.pershkrimi}</em>}
                    </span>
                    <b className="so-cmimi">{!sherbimi ? '' : ben ? euro(cmimiI(st)) : 'Nuk e bën'}</b>
                  </button>
                )
              })}
            </div>
            {f.persona > 1 && !f.stafi_id && !termin && (
              <label className="ndaj">
                <input type="checkbox" checked={f.ndaj_grupin} onChange={(e) => vendos('ndaj_grupin', e.target.checked)} />
                <span>
                  <strong>Ndaje grupin mes stafit</strong>
                  <small>Disa punojnë njëkohësisht, kështu grupi mbaron më shpejt</small>
                </span>
              </label>
            )}
          </section>
          )}

          <section className="hap">
            <h3><span className="nr-hapi">3</span> Data & ora</h3>
            <div className="rresht-data">
              <input type="date" value={f.data} onChange={(e) => vendos('data', e.target.value)} />
              <span className="ndihme">{f.data && ditaJaves(f.data)}</span>
            </div>
            {!f.sherbimi_id ? (
              <p className="ndihme">Zgjidh shërbimin për të parë oraret e lira.</p>
            ) : (
              <div className={`oraret ${dukeNgarkuar ? 'ngarkim' : ''}`}>
                {PJESET_E_DITES.map(([k, emri, ikona, nga, deri]) => {
                  const pjesa = oraret.filter((o) => minuta(o.ora) >= nga && minuta(o.ora) < deri)
                  if (!pjesa.length) return null
                  const lira = pjesa.filter((o) => o.te_lira > 0).length
                  return (
                    <div key={k} className="pjesa-dites">
                      <div className="pjesa-koka">
                        <span><Ikona emri={ikona} madhesia={14} /> {emri}</span>
                        <small>{lira ? `${lira} orare të lira` : 'E zënë plotësisht'}</small>
                        {k === 'agim' && Number(cil.shtesa_hershme) > 0 && (
                          <em>+{euro(cil.shtesa_hershme)}/person para {cil.ora_hershme}</em>
                        )}
                      </div>
                      <div className="slotet">
                        {pjesa.map((o) => (
                          <button
                            key={o.ora}
                            className={`slot ${f.ora === o.ora ? 'zgjedhur' : ''} ${o.te_lira === 0 ? 'zene' : ''}`}
                            disabled={o.te_lira === 0 && f.ora !== o.ora}
                            onClick={() => vendos('ora', o.ora, true)}
                            title={o.te_lira ? `${o.stafi.join(', ')} · mbaron ${o.mbaron}` : 'Nuk ka staf të lirë'}
                          >
                            <b>{o.ora}</b>
                            <small>{o.te_lira === 0 ? 'e zënë' : o.te_lira === 1 ? '1 e lirë' : `${o.te_lira} të lira`}</small>
                          </button>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
            {slot && slot.te_lira > 0 && (
              <div className="info-slot">
                <Ikona emri="check" madhesia={14} />
                <span>
                  <b>{slot.stafi.join(' & ')}</b> · {f.ora}–{slot.mbaron}
                  {slot.stafi.length > 1 && ' · grupi ndahet'}
                  {slot.pas_mbylljes && ' · zgjat pas orarit të punës'}
                </span>
              </div>
            )}
            {f.ora && slot && slot.te_lira === 0 && (
              <div className="info-slot paralajm"><Ikona emri="ora" madhesia={14} /> Ky orar është i zënë për zgjedhjen tënde.</div>
            )}
          </section>

          <section className="hap">
            <h3><span className="nr-hapi">4</span> Klientja</h3>
            <div className="fushat">
              <label>Emri dhe mbiemri
                <input value={f.klienti} onChange={(e) => vendos('klienti', e.target.value)} placeholder="p.sh. Arta Krasniqi" />
              </label>
              <label>Telefoni (WhatsApp)
                <input type="tel" value={f.telefoni} onChange={(e) => vendos('telefoni', e.target.value)} placeholder="044 123 456" />
              </label>
              <label>Ku bëhet
                <select value={f.vendi} onChange={(e) => vendos('vendi', e.target.value)}>
                  {Object.entries(VENDET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label>Statusi
                <select value={f.statusi} onChange={(e) => vendos('statusi', e.target.value)}>
                  {Object.entries(STATUSET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              {f.vendi !== 'salon' && (
                <label className="plot">Adresa / Hoteli
                  <input value={f.adresa} onChange={(e) => vendos('adresa', e.target.value)} placeholder="Qyteti, rruga ose emri i hotelit" />
                </label>
              )}
              <label className="plot">Shënime
                <textarea rows={2} value={f.shenime} onChange={(e) => vendos('shenime', e.target.value)}
                  placeholder={kategoria === 'nuse' ? 'Ora e kurorës, stili i flokëve, ngjyra e fustanit, alergji…' : 'Preferenca, alergji…'} />
              </label>
            </div>
          </section>
        </div>

        <aside className="permbledhja">
          <div className="perm-foto" style={{ '--ngjyra': sherbimi ? KATEGORITE[sherbimi.kategoria]?.ngjyra : 'var(--theks)' }}>
            <div>
              <span className="mbititull">{sherbimi ? KATEGORITE[sherbimi.kategoria]?.emri : 'Përmbledhja'}</span>
              <strong>{sherbimi?.emri || 'Zgjidh shërbimin'}</strong>
            </div>
          </div>
          <ul className="perm-rreshtat">
            <li><Ikona emri="kalendari" madhesia={15} /> {f.data ? `${ditaJaves(f.data)}, ${formatoDaten(f.data)}` : '—'}</li>
            <li><Ikona emri="ora" madhesia={15} /> {f.ora ? `${f.ora}${slot?.mbaron ? ` – ${slot.mbaron}` : ''}` : 'Zgjidh orën'}</li>
            <li><Ikona emri="stafi" madhesia={15} /> {emriKush}</li>
            <li><Ikona emri="grup" madhesia={15} /> {f.persona} {f.persona === 1 ? 'person' : 'persona'}</li>
          </ul>
          <div className="perm-cmimi">
            {shtesaPP > 0 && (
              <div className="perm-linja"><span>Përfshin shtesën e hershme</span><span>{euro(shtesaPP * f.persona)}</span></div>
            )}
            <div className="perm-linja">
              <span>Çmimi total (€)</span>
              <input
                type="number" min={0} step="1" className="cmimi-input"
                value={Math.round(totali * 100) / 100}
                onChange={(e) => setF((p) => ({ ...p, cmimiManual: e.target.value === '' ? null : Number(e.target.value) }))}
                aria-label="Çmimi total"
              />
            </div>
            <div className="perm-linja">
              <span>Kapari (€)</span>
              <input type="number" min={0} step="1" className="cmimi-input" value={f.kapari} onChange={(e) => vendos('kapari', e.target.value)} aria-label="Kapari" />
            </div>
            <div className="perm-total"><span>Mbetet për pagesë</span><strong>{euro(mbetja)}</strong></div>
            {f.cmimiManual != null && f.cmimiManual !== cmimiAuto && sherbimi && (
              <button className="lidhje" onClick={() => setF((p) => ({ ...p, cmimiManual: null }))}>
                Kthe çmimin sipas listës ({euro(cmimiAuto)})
              </button>
            )}
          </div>

          {gabim && (
            <div className="gabim">
              {gabim}
              {alternativa.length > 0 && (
                <div className="alternativa">
                  <small>Orare të lira afër:</small>
                  {alternativa.map((o) => <button key={o} className="chip" onClick={() => vendos('ora', o, true)}>{o}</button>)}
                </div>
              )}
            </div>
          )}

          <div className="perm-veprime">
            {perplasje ? (
              <button className="btn paralajm plot" onClick={() => ruaj(true)} disabled={dukeRuajtur}>Ruaj gjithsesi (mbingarkesë)</button>
            ) : (
              <button className="btn kryesor plot" onClick={() => ruaj(false)} disabled={dukeRuajtur}>
                {dukeRuajtur ? 'Duke ruajtur…' : termin ? 'Ruaj ndryshimet' : 'Konfirmo rezervimin'}
              </button>
            )}
            {termin && (
              <div className="rresht-veprime">
                {linkWhatsApp(termin) && <a className="btn wa" href={linkWhatsApp(termin)}><IkonaWhatsApp /> Kujtesë</a>}
                <button className="btn rrezik" onClick={fshi}><Ikona emri="fshi" madhesia={15} /> Fshi</button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
