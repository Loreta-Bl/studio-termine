import { KATEGORITE, STATUSET, VENDET, euro, formatoDaten, linkWhatsApp } from '../api'
import Ikona, { Avatar, IkonaWhatsApp } from './Ikona'

export default function TerminKarte({ t, onHap, onPaguaj, meDate = false }) {
  const wa = linkWhatsApp(t)
  const iPaguar = t.mbetja <= 0 || t.statusi === 'perfunduar'
  const mundPaguhet = onPaguaj && !iPaguar && t.statusi !== 'anuluar'
  return (
    <li className={`termin-karte ${t.statusi}`} onClick={() => onHap?.(t)}>
      <span className="tk-shirit" style={{ background: KATEGORITE[t.kategoria]?.ngjyra }} />
      <div className="tk-ora">
        {meDate && <span className="tk-data">{formatoDaten(t.data, false)}</span>}
        <b>{t.ora}</b>
        <small>{t.ora_mbarimit}</small>
      </div>
      <div className="tk-info">
        <strong>
          {t.kategoria === 'nuse' && <Ikona emri="kurore" madhesia={13} className="ar" />} {t.klienti}
        </strong>
        <span>{t.sherbimi}{t.persona > 1 && ` · ${t.persona} persona`}</span>
        <span className="tk-meta">
          <Ikona emri="vendi" madhesia={12} /> {VENDET[t.vendi]}{t.adresa && ` – ${t.adresa}`}
        </span>
        {t.shenime && <span className="tk-meta tk-shenim">“{t.shenime}”</span>}
      </div>
      <div className="tk-djathtas">
        <span className="tk-cmimi">{euro(t.cmimi)}</span>
        <span className={`status ${t.statusi}`}>{STATUSET[t.statusi]}</span>
        {t.stafi_emri && (
          <span className="tk-stafi" title={t.stafi_emri}>
            <Avatar staf={{ emri: t.stafi_emri, foto: t.stafi_foto, ngjyra: t.stafi_ngjyra }} madhesia={20} />
            <span>{t.stafi_emri.split(' ')[0]}</span>
          </span>
        )}
      </div>
      {(wa || mundPaguhet) && t.statusi !== 'anuluar' && (
        <div className="tk-veprime" onClick={(e) => e.stopPropagation()}>
          {!iPaguar && <span className="borxh">Mbetja {euro(t.mbetja)}</span>}
          <span className="hapesire" />
          {wa && <a className="btn wa vogel" href={wa} title="Hap WhatsApp me kujtesën e gatshme"><IkonaWhatsApp madhesia={14} /> Kujtesë</a>}
          {mundPaguhet && <button className="btn paguaj vogel" onClick={() => onPaguaj(t)}><Ikona emri="check" madhesia={14} /> U pagua</button>}
        </div>
      )}
    </li>
  )
}
