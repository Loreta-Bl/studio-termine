import { useMemo, useState } from 'react'
import { api, KATEGORITE, STATUSET, VENDET, euro, formatoDaten, iso } from '../api'
import Ikona, { Avatar } from './Ikona'

export default function ListaTermineve({ terminet, stafi, menaxhere, onHap, rifresko, trego }) {
  const [pastro, setPastro] = useState(null) // null | { anuluara: bool }
  const [kerko, setKerko] = useState('')
  const [kategoria, setKategoria] = useState('')
  const [stafiId, setStafiId] = useState('')
  const [statusi, setStatusi] = useState('')
  const [teArdhshme, setTeArdhshme] = useState(true)

  const sot = iso(new Date())
  const lista = useMemo(() => {
    const q = kerko.trim().toLowerCase()
    return terminet.filter(
      (t) =>
        (!q || t.klienti.toLowerCase().includes(q) || (t.telefoni || '').includes(q)) &&
        (!kategoria || t.kategoria === kategoria) &&
        (!stafiId || String(t.stafi_id) === stafiId) &&
        (!statusi || t.statusi === statusi) &&
        (!teArdhshme || t.data >= sot)
    )
  }, [terminet, kerko, kategoria, stafiId, statusi, teArdhshme, sot])

  const total = lista.filter((t) => t.statusi !== 'anuluar').reduce((a, t) => a + t.cmimi, 0)
  const nrPerfunduara = terminet.filter((t) => t.statusi === 'perfunduar').length
  const nrAnuluara = terminet.filter((t) => t.statusi === 'anuluar').length
  const sa = pastro ? nrPerfunduara + (pastro.anuluara ? nrAnuluara : 0) : 0

  const fshiNjeren = async (t) => {
    if (!confirm(`Ta fshij përgjithmonë terminin e ${t.klienti} (${formatoDaten(t.data)})?`)) return
    await api.fshiTermin(t.id)
    trego('Termini u fshi')
    rifresko()
  }

  const konfirmoPastrimin = async () => {
    const r = await api.fshiPerfunduarat(pastro.anuluara)
    setPastro(null)
    trego(`U fshinë ${r.fshire} termine`)
    rifresko()
  }

  return (
    <section className="karte">
      <div className="filtrat">
        <div className="kerko">
          <Ikona emri="kerko" madhesia={16} />
          <input placeholder="Kërko emrin ose telefonin…" value={kerko} onChange={(e) => setKerko(e.target.value)} />
        </div>
        <select value={kategoria} onChange={(e) => setKategoria(e.target.value)}>
          <option value="">Të gjitha kategoritë</option>
          {Object.entries(KATEGORITE).map(([k, v]) => <option key={k} value={k}>{v.emri}</option>)}
        </select>
        {menaxhere && (
          <select value={stafiId} onChange={(e) => setStafiId(e.target.value)}>
            <option value="">I gjithë stafi</option>
            {stafi.map((s) => <option key={s.id} value={s.id}>{s.emri}</option>)}
          </select>
        )}
        <select value={statusi} onChange={(e) => setStatusi(e.target.value)}>
          <option value="">Çdo status</option>
          {Object.entries(STATUSET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={teArdhshme} onChange={(e) => setTeArdhshme(e.target.checked)} />
          Vetëm të ardhshmet
        </label>
      </div>
      <div className="lista-koka">
        <p className="ndihme">{lista.length} termine · {euro(total)}</p>
        {menaxhere && <button
          className="btn dyte vogel"
          onClick={() => setPastro({ anuluara: false })}
          disabled={nrPerfunduara + nrAnuluara === 0}
          title="Fshi terminet që janë kryer"
        >
          <Ikona emri="fshi" madhesia={14} /> Fshi të përfunduarat ({nrPerfunduara})
        </button>}
      </div>

      {lista.length === 0 ? (
        <div className="bosh"><Ikona emri="terminet" madhesia={32} /><p>Asnjë termin nuk përputhet me filtrat.</p></div>
      ) : (
        <div className="tabela-wrap">
          <table className="tabela">
            <thead>
              <tr>
                <th>Data & ora</th><th>Klientja</th><th>Shërbimi</th><th>Stafi</th><th>Vendi</th>
                <th className="num">Çmimi</th><th className="num">Mbetja</th><th>Statusi</th><th />
              </tr>
            </thead>
            <tbody>
              {lista.map((t) => (
                <tr key={t.id} className={t.statusi === 'anuluar' ? 'anuluar' : ''} onClick={() => onHap(t)}>
                  <td><b>{formatoDaten(t.data, false)}</b><small className="nen">{t.ora}–{t.ora_mbarimit}</small></td>
                  <td><b>{t.klienti}</b>{t.telefoni && <small className="nen">{t.telefoni}</small>}</td>
                  <td>
                    <span className="pika" style={{ background: KATEGORITE[t.kategoria]?.ngjyra }} />
                    {t.sherbimi}{t.persona > 1 && ` ×${t.persona}`}
                  </td>
                  <td>
                    {t.stafi_emri && (
                      <span className="tk-stafi">
                        <Avatar staf={{ emri: t.stafi_emri, foto: t.stafi_foto, ngjyra: t.stafi_ngjyra }} madhesia={22} />
                        {t.stafi_emri}
                      </span>
                    )}
                  </td>
                  <td>{VENDET[t.vendi]}</td>
                  <td className="num">{euro(t.cmimi)}</td>
                  <td className="num"><b className={t.mbetja > 0 && t.statusi !== 'perfunduar' ? 'borxh' : ''}>{euro(t.statusi === 'perfunduar' ? 0 : t.mbetja)}</b></td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select
                      className={`status-select ${t.statusi}`}
                      value={t.statusi}
                      onChange={async (e) => { await api.ndryshoStatusin(t.id, e.target.value); rifresko() }}
                    >
                      {Object.entries(STATUSET).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button className="btn-fshi" onClick={() => fshiNjeren(t)} title="Fshi këtë termin" aria-label={`Fshi terminin e ${t.klienti}`}>
                      <Ikona emri="fshi" madhesia={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pastro && (
        <div className="modal-sfond" onMouseDown={(e) => e.target === e.currentTarget && setPastro(null)}>
          <div className="modal vogel" role="dialog" aria-label="Fshi terminet e përfunduara">
            <div className="modal-koka">
              <h2>Fshi terminet e kryera</h2>
              <button className="btn ikone" onClick={() => setPastro(null)} aria-label="Mbyll"><Ikona emri="x" /></button>
            </div>
            <p>
              Do të fshihen përgjithmonë <b>{nrPerfunduara} termine të përfunduara</b>
              {pastro.anuluara && <> dhe <b>{nrAnuluara} të anuluara</b></>}.
            </p>
            {nrAnuluara > 0 && (
              <label className="check">
                <input type="checkbox" checked={pastro.anuluara} onChange={(e) => setPastro({ anuluara: e.target.checked })} />
                Fshi edhe terminet e anuluara ({nrAnuluara})
              </label>
            )}
            <div className="info-slot paralajm">
              <Ikona emri="ora" madhesia={14} /> Ky veprim nuk kthehet. Edhe statistikat e sezonit nuk do t'i numërojnë më këto termine.
            </div>
            <div className="modal-fund">
              <span className="hapesire" />
              <button className="btn dyte" onClick={() => setPastro(null)}>Anulo</button>
              <button className="btn fshi-plot" onClick={konfirmoPastrimin} disabled={sa === 0}>
                <Ikona emri="fshi" madhesia={15} /> Fshi {sa} termine
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
