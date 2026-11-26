import { useMemo } from 'react'
import { diteDeri, euro, formatoDaten, ditaJaves, iso, minuta, teksDitesh } from '../api'
import Ikona, { Avatar } from './Ikona'
import TerminKarte from './TerminKarte'

function pershendetje() {
  const h = new Date().getHours()
  if (h < 12) return 'Mirëmëngjes'
  if (h < 18) return 'Mirëdita'
  return 'Mirëmbrëma'
}

export default function Paneli({ terminet, stafi, cil, onHap, onPaguaj, onShto }) {
  const sot = iso(new Date())
  const aktive = useMemo(() => terminet.filter((t) => t.statusi !== 'anuluar'), [terminet])
  const terminetSot = aktive.filter((t) => t.data === sot)
  const teArdhshme = aktive.filter((t) => t.data > sot)
  const javes = aktive.filter((t) => t.data >= sot && diteDeri(t.data) <= 7)
  const tani = new Date().toTimeString().slice(0, 5)
  const iArdhshmi = terminetSot.find((t) => t.ora >= tani) || teArdhshme[0]
  const nuset = teArdhshme.filter((t) => t.kategoria === 'nuse')
  const hapura = aktive.filter((t) => t.statusi !== 'perfunduar' && t.mbetja > 0 && t.data <= sot)
  const borxhi = hapura.reduce((a, t) => a + t.mbetja, 0)
  const pritet = teArdhshme.reduce((a, t) => a + t.mbetja, 0)
  const staf = stafi.filter((s) => s.aktive)

  // Sa e ngarkuar është secila sot (minuta pune / orar pune)
  const oretPunes = (minuta(cil.ora_mbylljes) - minuta(cil.ora_hapjes)) || 1

  return (
    <div className="paneli">
      <section className="hero">
        <div className="hero-dekor" aria-hidden="true" />
        <div className="hero-tekst">
          <span className="mbititull">{ditaJaves(sot)}, {formatoDaten(sot)}</span>
          <h2>{pershendetje()}</h2>
          <p>
            {terminetSot.length
              ? `Sot keni ${terminetSot.length} termin${terminetSot.length > 1 ? 'e' : ''} · ${euro(terminetSot.reduce((a, t) => a + t.cmimi, 0))}`
              : 'Sot nuk keni asnjë termin. Ditë e qetë për t’u përgatitur.'}
          </p>
          <div className="hero-veprime">
            <button className="btn drite" onClick={() => onShto(sot)}><Ikona emri="plus" madhesia={16} /> Termin i ri</button>
          </div>
        </div>
        {iArdhshmi && (
          <button className="hero-karta" onClick={() => onHap(iArdhshmi)}>
            <span className="mbititull">Termini i radhës</span>
            <strong>{iArdhshmi.klienti}</strong>
            <span>{teksDitesh(diteDeri(iArdhshmi.data))} · {iArdhshmi.ora}</span>
            <small>{iArdhshmi.sherbimi}</small>
            {iArdhshmi.stafi_emri && (
              <span className="hk-stafi">
                <Avatar staf={{ emri: iArdhshmi.stafi_emri, foto: iArdhshmi.stafi_foto, ngjyra: iArdhshmi.stafi_ngjyra }} madhesia={22} />
                {iArdhshmi.stafi_emri}
              </span>
            )}
          </button>
        )}
      </section>

      <div className="kpi-rresht">
        <div className="kpi">
          <span className="kpi-ikona"><Ikona emri="kalendari" /></span>
          <div><small>7 ditët e ardhshme</small><strong>{javes.length}</strong><em>termine</em></div>
        </div>
        <div className="kpi">
          <span className="kpi-ikona ar"><Ikona emri="kurore" /></span>
          <div><small>Nuse të rezervuara</small><strong>{nuset.length}</strong><em>{nuset[0] ? `e para ${formatoDaten(nuset[0].data, false)}` : '—'}</em></div>
        </div>
        <div className="kpi">
          <span className="kpi-ikona gjelber"><Ikona emri="euro" /></span>
          <div><small>Pritet të arkëtohet</small><strong>{euro(pritet)}</strong><em>nga terminet e ardhshme</em></div>
        </div>
        <div className={`kpi ${borxhi > 0 ? 'alarm' : ''}`}>
          <span className="kpi-ikona portokalli"><Ikona emri="ora" /></span>
          <div><small>Pagesa të hapura</small><strong>{euro(borxhi)}</strong><em>{hapura.length} termine deri sot</em></div>
        </div>
      </div>

      <div className="paneli-grid">
        <section className="karte">
          <div className="karte-koka">
            <h3>Stafi sot</h3>
            <span className="ndihme">{cil.ora_hapjes} – {cil.ora_mbylljes}</span>
          </div>
          <ul className="stafi-sot">
            {staf.map((s) => {
              const tes = terminetSot.filter((t) => t.stafi_id === s.id)
              const zene = tes.reduce((a, t) => a + t.kohezgjatja, 0)
              const tjetri = tes.find((t) => t.ora >= tani)
              return (
                <li key={s.id}>
                  <Avatar staf={s} madhesia={40} />
                  <div className="ss-info">
                    <strong>{s.emri}</strong>
                    <small>{s.roli === 'kryesore' ? 'Artiste kryesore' : 'Punëtore'} · {tes.length ? `${tes.length} termine` : 'e lirë gjithë ditën'}</small>
                    <span className="ss-bar"><i style={{ width: `${Math.min(100, (zene / oretPunes) * 100)}%`, background: s.ngjyra }} /></span>
                  </div>
                  <span className="ss-tjetri">{tjetri ? tjetri.ora : '—'}</span>
                </li>
              )
            })}
          </ul>

          <div className="karte-koka ndares"><h3>Sot</h3></div>
          {terminetSot.length === 0 ? (
            <p className="ndihme">Asnjë termin sot.</p>
          ) : (
            <ul className="orari">{terminetSot.map((t) => <TerminKarte key={t.id} t={t} onHap={onHap} onPaguaj={onPaguaj} />)}</ul>
          )}
        </section>

        <section className="karte">
          <div className="karte-koka"><h3>Në vazhdim</h3></div>
          {teArdhshme.length === 0 ? (
            <p className="ndihme">S’ka termine të ardhshme.</p>
          ) : (
            <ul className="orari">{teArdhshme.slice(0, 5).map((t) => <TerminKarte key={t.id} t={t} onHap={onHap} meDate />)}</ul>
          )}

          {hapura.length > 0 && (
            <>
              <div className="karte-koka ndares"><h3>Pagesa të hapura</h3></div>
              <ul className="orari">{hapura.map((t) => <TerminKarte key={t.id} t={t} onHap={onHap} onPaguaj={onPaguaj} meDate />)}</ul>
            </>
          )}

          <div className="karte-koka ndares"><h3>Nuset e verës</h3></div>
          {nuset.length === 0 ? (
            <p className="ndihme">Ende pa nuse të rezervuara.</p>
          ) : (
            <ul className="nuse-lista">
              {nuset.map((t) => (
                <li key={t.id} onClick={() => onHap(t)}>
                  <span className="nuse-data"><b>{Number(t.data.slice(8))}</b>{formatoDaten(t.data).split(' ')[1].slice(0, 3)}</span>
                  <div>
                    <strong>{t.klienti}</strong>
                    <small>{t.sherbimi} · {t.ora}{t.stafi_emri ? ` · ${t.stafi_emri}` : ''}</small>
                  </div>
                  <span className="pas">{teksDitesh(diteDeri(t.data))}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
