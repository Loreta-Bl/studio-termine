"""
API për studiot e make-up & flokëve (shumë studio në një aplikacion – secila me të dhënat e veta)
Menaxhon terminet e verës (nuse, shoqëruese, make-up i rregullt, flokë),
stafin (artistja kryesore + punëtoret) dhe disponueshmërinë sipas orarit.

Ekzekuto:  uvicorn main:app --reload --port 8000
"""
import os
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import date, datetime
from math import ceil
from pathlib import Path
from typing import Literal, Optional

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import siguria

DB_PATH = Path(os.environ.get("GLAMOUR_DB", Path(__file__).parent / "termine.db"))

app = FastAPI(title="Studio Termine API", version="4.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# (emri, kategoria, kohëzgjatja_min, çmimi_punëtore, çmimi_kryesore, foto)
SHERBIMET_FILLESTARE = [
    ("Make-up Nuse", "nuse", 120, 100.0, 150.0, None),
    ("Flokë Nuse", "nuse", 120, 80.0, 120.0, None),
    ("Paketa Nuse (Make-up + Flokë)", "nuse", 210, 170.0, 250.0, None),
    ("Provë Nuse", "nuse", 90, 35.0, 50.0, None),
    ("Make-up i rregullt", "rregullt", 60, 25.0, 35.0, None),
    ("Flokë (modelim)", "rregullt", 45, 20.0, 25.0, None),
    ("Make-up + Flokë", "rregullt", 90, 40.0, 55.0, None),
    ("Make-up Shoqëruese / Kumbara", "shoqeruese", 75, 35.0, 50.0, None),
    ("Make-up Synet / Fejesë", "evente", 75, 30.0, 45.0, None),
    ("Make-up Mbrëmje / Maturë", "evente", 60, 30.0, 40.0, None),
]

NGJYRAT_STAFIT = ["#9c2f5a", "#b8915a", "#5b7f95", "#7a5c99", "#3f8073", "#c0603a", "#46505e"]

CILESIMET_FILLESTARE = {
    "ora_hapjes": "04:00",
    "ora_mbylljes": "22:00",
    "ora_hershme": "07:00",       # para kësaj ore aplikohet shtesa
    "shtesa_hershme": "10",       # € për person
    "hapi_minuta": "30",
    "foto_kopertine": "",
}

# ---------------------------------------------------------------- Databaza


@contextmanager
def db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def _kolonat(c, tabela):
    return {r["name"] for r in c.execute(f"PRAGMA table_info({tabela})")}


def init_db():
    with db() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS cilesimet (celesi TEXT PRIMARY KEY, vlera TEXT NOT NULL);  -- v3 (vetëm për migrim)
            CREATE TABLE IF NOT EXISTS studiot (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                emri TEXT NOT NULL,
                kodi TEXT NOT NULL UNIQUE,      -- kodi që punëtoret përdorin për t'u bashkuar
                krijuar TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS cilesimet_studios (
                studio_id INTEGER NOT NULL REFERENCES studiot(id) ON DELETE CASCADE,
                celesi TEXT NOT NULL,
                vlera TEXT NOT NULL,
                PRIMARY KEY (studio_id, celesi)
            );
            CREATE TABLE IF NOT EXISTS perdoruesit (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                emri TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE COLLATE NOCASE,
                fjalekalimi TEXT NOT NULL,                  -- vetëm hash PBKDF2
                roli TEXT NOT NULL DEFAULT 'punetore',      -- admin | kryesore | punetore
                statusi TEXT NOT NULL DEFAULT 'ne_pritje',  -- aktiv | ne_pritje | joaktiv
                stafi_id INTEGER REFERENCES stafi(id) ON DELETE SET NULL,
                krijuar TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sesionet (
                token_hash TEXT PRIMARY KEY,
                perdoruesi_id INTEGER NOT NULL REFERENCES perdoruesit(id) ON DELETE CASCADE,
                skadon TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS rivendosjet (
                perdoruesi_id INTEGER PRIMARY KEY REFERENCES perdoruesit(id) ON DELETE CASCADE,
                kodi_hash TEXT NOT NULL,
                skadon TEXT NOT NULL,
                provat INTEGER NOT NULL DEFAULT 0,
                kerkuar TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS stafi (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                emri TEXT NOT NULL,
                roli TEXT NOT NULL DEFAULT 'punetore',   -- kryesore | punetore
                telefoni TEXT,
                ngjyra TEXT NOT NULL DEFAULT '#9c2f5a',
                foto TEXT,
                aktive INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS cmimet_stafit (
                stafi_id INTEGER NOT NULL REFERENCES stafi(id) ON DELETE CASCADE,
                sherbimi_id INTEGER NOT NULL REFERENCES sherbimet(id) ON DELETE CASCADE,
                cmimi REAL,                         -- NULL = çmimi bazë i shërbimit
                kryen INTEGER NOT NULL DEFAULT 1,   -- 0 = nuk e bën këtë shërbim
                PRIMARY KEY (stafi_id, sherbimi_id)
            );
            CREATE TABLE IF NOT EXISTS sherbimet (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                emri TEXT NOT NULL,
                kategoria TEXT NOT NULL,
                kohezgjatja INTEGER NOT NULL,
                cmimi REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS terminet (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                klienti TEXT NOT NULL,
                telefoni TEXT,
                sherbimi_id INTEGER NOT NULL REFERENCES sherbimet(id),
                data TEXT NOT NULL,
                ora TEXT NOT NULL,
                kohezgjatja INTEGER NOT NULL,
                cmimi REAL NOT NULL,
                kapari REAL NOT NULL DEFAULT 0,
                vendi TEXT NOT NULL DEFAULT 'salon',
                adresa TEXT,
                persona INTEGER NOT NULL DEFAULT 1,
                shenime TEXT,
                statusi TEXT NOT NULL DEFAULT 'konfirmuar',
                krijuar TEXT NOT NULL
            );
            """
        )
        # --- migrimet nga versioni 1 ---
        ks = _kolonat(c, "sherbimet")
        if "cmimi_kryesore" not in ks:
            c.execute("ALTER TABLE sherbimet ADD COLUMN cmimi_kryesore REAL")
            # në v1 kishte vetëm një çmim (atë të artistes) → punëtoret ~30% më lirë
            c.execute("UPDATE sherbimet SET cmimi_kryesore = cmimi, cmimi = ROUND(cmimi * 0.7 / 5) * 5")
        if "foto" not in ks:
            c.execute("ALTER TABLE sherbimet ADD COLUMN foto TEXT")
        if "pershkrimi" not in _kolonat(c, "stafi"):
            c.execute("ALTER TABLE stafi ADD COLUMN pershkrimi TEXT")
        kt = _kolonat(c, "terminet")
        for kol, tip in [("stafi_id", "INTEGER REFERENCES stafi(id)"), ("niveli", "TEXT"),
                         ("grupi", "TEXT"), ("shtesa", "REAL NOT NULL DEFAULT 0")]:
            if kol not in kt:
                c.execute(f"ALTER TABLE terminet ADD COLUMN {kol} {tip}")

        for tabela in ("stafi", "sherbimet", "terminet", "perdoruesit"):
            if "studio_id" not in _kolonat(c, tabela):
                c.execute(f"ALTER TABLE {tabela} ADD COLUMN studio_id INTEGER REFERENCES studiot(id)")
        if "pronare" not in _kolonat(c, "perdoruesit"):
            c.execute("ALTER TABLE perdoruesit ADD COLUMN pronare INTEGER NOT NULL DEFAULT 0")
        c.execute("UPDATE sherbimet SET cmimi_kryesore = cmimi WHERE cmimi_kryesore IS NULL")

        # --- migrimi në studio: të dhënat e vjetra bëhen studioja e parë ---
        ka_te_vjetra = any(
            c.execute(f"SELECT 1 FROM {t} WHERE studio_id IS NULL LIMIT 1").fetchone()
            for t in ("stafi", "sherbimet", "terminet", "perdoruesit")
        )
        if ka_te_vjetra:
            vjeter = {r["celesi"]: r["vlera"] for r in c.execute("SELECT * FROM cilesimet")}
            emri = vjeter.get("emri_salonit") or "Studioja ime"
            if emri.lower().startswith("glamour"):
                emri = "Studioja ime"
            sid = c.execute("SELECT id FROM studiot ORDER BY id LIMIT 1").fetchone()
            sid = sid["id"] if sid else _krijo_studio_rresht(c, emri)
            for k, v in {**CILESIMET_FILLESTARE, **{k: v for k, v in vjeter.items() if k != "emri_salonit"}}.items():
                c.execute("INSERT OR IGNORE INTO cilesimet_studios VALUES (?,?,?)", (sid, k, v))
            for t in ("stafi", "sherbimet", "terminet", "perdoruesit"):
                c.execute(f"UPDATE {t} SET studio_id=? WHERE studio_id IS NULL", (sid,))
            i_pari = c.execute("SELECT id FROM perdoruesit WHERE studio_id=? ORDER BY id LIMIT 1", (sid,)).fetchone()
            if i_pari:
                c.execute("UPDATE perdoruesit SET pronare=1 WHERE id=?", (i_pari["id"],))
def _kod_studioje() -> str:
    """Kod 6-shkronjësh pa karaktere që ngatërrohen (0/O, 1/I)."""
    import secrets as _s
    return "".join(_s.choice("ABCDEFGHJKLMNPQRSTUVWXYZ23456789") for _ in range(6))


def _krijo_studio_rresht(c, emri: str) -> int:
    while True:
        kodi = _kod_studioje()
        if not c.execute("SELECT 1 FROM studiot WHERE kodi=?", (kodi,)).fetchone():
            break
    return c.execute(
        "INSERT INTO studiot (emri, kodi, krijuar) VALUES (?,?,?)",
        (emri.strip(), kodi, datetime.now().isoformat(timespec="seconds")),
    ).lastrowid


def krijo_studio(c, emri: str) -> int:
    """Studio e re me cilësimet dhe shërbimet fillestare (çmimet i ndryshon vetë studioja)."""
    sid = _krijo_studio_rresht(c, emri)
    for k, v in CILESIMET_FILLESTARE.items():
        c.execute("INSERT INTO cilesimet_studios VALUES (?,?,?)", (sid, k, v))
    c.executemany(
        "INSERT INTO sherbimet (emri, kategoria, kohezgjatja, cmimi, cmimi_kryesore, foto, studio_id) VALUES (?,?,?,?,?,?,?)",
        [(*x, sid) for x in SHERBIMET_FILLESTARE],
    )
    return sid


def _hiq_unique_nga_sherbimet():
    """Versionet e vjetra kishin emrin e shërbimit UNIQUE për gjithë databazën – tani vlen për studio."""
    conn = sqlite3.connect(DB_PATH, isolation_level=None)
    try:
        sql = conn.execute("SELECT sql FROM sqlite_master WHERE name='sherbimet'").fetchone()
        if not sql or "UNIQUE" not in sql[0]:
            return
        kol = [r[1] for r in conn.execute("PRAGMA table_info(sherbimet)")]
        conn.execute("PRAGMA foreign_keys=OFF")
        conn.execute("BEGIN")
        conn.execute(
            """CREATE TABLE sherbimet_e_re (
                id INTEGER PRIMARY KEY AUTOINCREMENT, emri TEXT NOT NULL, kategoria TEXT NOT NULL,
                kohezgjatja INTEGER NOT NULL, cmimi REAL NOT NULL, cmimi_kryesore REAL, foto TEXT,
                studio_id INTEGER REFERENCES studiot(id))"""
        )
        teper = [k for k in ("cmimi_kryesore", "foto", "studio_id") if k in kol]
        kolonat = ["id", "emri", "kategoria", "kohezgjatja", "cmimi", *teper]
        conn.execute(f"INSERT INTO sherbimet_e_re ({', '.join(kolonat)}) SELECT {', '.join(kolonat)} FROM sherbimet")
        conn.execute("DROP TABLE sherbimet")
        conn.execute("ALTER TABLE sherbimet_e_re RENAME TO sherbimet")
        conn.execute("COMMIT")
        conn.execute("PRAGMA foreign_keys=ON")
    finally:
        conn.close()


init_db()
_hiq_unique_nga_sherbimet()

# ---------------------------------------------------------------- Ndihmës


def _min(ora: str) -> int:
    h, m = ora.split(":")
    return int(h) * 60 + int(m)


def _ora(minuta: int) -> str:
    return f"{(minuta // 60) % 24:02d}:{minuta % 60:02d}"


def cilesimet(c, studio_id: int) -> dict:
    d = {r["celesi"]: r["vlera"] for r in c.execute("SELECT * FROM cilesimet_studios WHERE studio_id=?", (studio_id,))}
    st = c.execute("SELECT emri FROM studiot WHERE id=?", (studio_id,)).fetchone()
    d["emri_salonit"] = st["emri"] if st else ""
    for k, v in CILESIMET_FILLESTARE.items():
        d.setdefault(k, v)
    return d


SELECT_TERMIN = """
    SELECT t.*, s.emri AS sherbimi, s.kategoria AS kategoria, s.foto AS sherbimi_foto,
           st.emri AS stafi_emri, st.roli AS stafi_roli, st.ngjyra AS stafi_ngjyra, st.foto AS stafi_foto
    FROM terminet t
    JOIN sherbimet s ON s.id = t.sherbimi_id
    LEFT JOIN stafi st ON st.id = t.stafi_id
"""


def _termin_dict(r) -> dict:
    d = dict(r)
    d["ora_mbarimit"] = _ora(_min(d["ora"]) + d["kohezgjatja"])
    d["mbetja"] = round(d["cmimi"] - d["kapari"], 2)
    return d


def _merr_termin(c, tid):
    r = c.execute(SELECT_TERMIN + " WHERE t.id=?", (tid,)).fetchone()
    if not r:
        raise HTTPException(404, "Termini nuk u gjet")
    return _termin_dict(r)


def _zene(c, data: str, perjashto: tuple = ()) -> dict:
    """{stafi_id: [(fillimi, fundi), ...]} për një ditë."""
    z: dict = {}
    for r in c.execute(
        "SELECT id, stafi_id, ora, kohezgjatja FROM terminet WHERE data=? AND statusi!='anuluar'", (data,)
    ):
        if r["id"] in perjashto:
            continue
        f = _min(r["ora"])
        z.setdefault(r["stafi_id"], []).append((f, f + r["kohezgjatja"]))
    return z


def _eshte_e_lire(zene: dict, sid: int, f: int, e: int) -> bool:
    return all(not (f < b and a < e) for a, b in zene.get(sid, []))


def _cmimi_baze(sherbimi, roli: str) -> float:
    """Çmimi i listës kur personi nuk ka çmim të vetin për këtë shërbim."""
    if roli == "kryesore":
        return sherbimi["cmimi_kryesore"] or sherbimi["cmimi"]
    return sherbimi["cmimi"]


def _cmimi_per_person(c, sherbimi, staf) -> float:
    """Çmimi i një personi për një shërbim: i veti nëse e ka vendosur, përndryshe çmimi bazë."""
    r = c.execute(
        "SELECT cmimi FROM cmimet_stafit WHERE stafi_id=? AND sherbimi_id=?", (staf["id"], sherbimi["id"])
    ).fetchone()
    if r and r["cmimi"] is not None:
        return r["cmimi"]
    return _cmimi_baze(sherbimi, staf["roli"])


def _e_kryen(c, staf_id: int, sherbimi_id: int) -> bool:
    r = c.execute(
        "SELECT kryen FROM cmimet_stafit WHERE stafi_id=? AND sherbimi_id=?", (staf_id, sherbimi_id)
    ).fetchone()
    return not r or bool(r["kryen"])


def _kandidatet(c, niveli: str, stafi_id: Optional[int], sherbimi=None):
    if stafi_id:
        r = c.execute("SELECT * FROM stafi WHERE id=?", (stafi_id,)).fetchone()
        if not r or (sherbimi is not None and r["studio_id"] != sherbimi["studio_id"]):
            raise HTTPException(404, "Ky anëtar i stafit nuk ekziston")
        if sherbimi is not None and not _e_kryen(c, stafi_id, sherbimi["id"]):
            raise HTTPException(400, f"{r['emri']} nuk e bën shërbimin “{sherbimi['emri']}”.")
        return [dict(r)]
    sql = "SELECT * FROM stafi WHERE aktive=1"
    if sherbimi is not None:
        sql += f" AND studio_id={int(sherbimi['studio_id'])}"
    if niveli in ("kryesore", "punetore"):
        sql += f" AND roli='{niveli}'"
    lista = [dict(r) for r in c.execute(sql + " ORDER BY id")]
    if sherbimi is not None:
        lista = [s for s in lista if _e_kryen(c, s["id"], sherbimi["id"])]
        # "Kushdo": e para e lira me çmimin më të ulët për klienten
        lista.sort(key=lambda s: (_cmimi_per_person(c, sherbimi, s), s["id"]))
    if not lista:
        emri = {"kryesore": "artiste kryesore", "punetore": "punëtore"}.get(niveli, "staf")
        pse = " që e bën këtë shërbim" if sherbimi is not None else ""
        raise HTTPException(400, f"Nuk ke asnjë {emri} aktive{pse}. Shiko faqen Stafi.")
    return lista


def _shtesa_hershme(cil: dict, ora: str, persona: int) -> float:
    if _min(ora) < _min(cil["ora_hershme"]):
        return float(cil["shtesa_hershme"] or 0) * persona
    return 0.0


def _ploto_planin(c, sherbimi, data: str, ora: str, persona: int, niveli: str,
                  stafi_id: Optional[int], ndaj: bool, kohezgjatja: Optional[int] = None,
                  perjashto: tuple = (), cil: Optional[dict] = None):
    """
    Gjen kush e kryen terminin. Kthen listë [(staf, persona, kohëzgjatja)]
    ose None kur s'ka staf të lirë.
    """
    cil = cil or cilesimet(c, sherbimi["studio_id"])
    kand = _kandidatet(c, niveli, stafi_id, sherbimi)
    zene = _zene(c, data, perjashto)
    f = _min(ora)
    baza = sherbimi["kohezgjatja"]

    if ndaj and persona > 1 and not stafi_id:
        # Nda grupin mes sa më shumë stafi të lirë → mbaron më shpejt
        for k in range(min(persona, len(kand)), 0, -1):
            zgjatja = ceil(persona / k) * baza
            te_lira = [s for s in kand if _eshte_e_lire(zene, s["id"], f, f + zgjatja)]
            if len(te_lira) >= k:
                plani = []
                mbeten = persona
                for i, s in enumerate(te_lira[:k]):
                    sa = ceil(mbeten / (k - i))
                    plani.append((s, sa, sa * baza))
                    mbeten -= sa
                return plani
        return None

    zgjatja = kohezgjatja or baza * persona
    for s in kand:
        if _eshte_e_lire(zene, s["id"], f, f + zgjatja):
            return [(s, persona, zgjatja)]
    return None


# ---------------------------------------------------------------- Modelet

STATUSET = {"konfirmuar", "ne_pritje", "perfunduar", "anuluar"}
VENDET = {"salon", "shtepi", "hotel"}
Niveli = Literal["kryesore", "punetore", "kushdo"]


class Sherbim(BaseModel):
    emri: str = Field(min_length=2)
    kategoria: str
    kohezgjatja: int = Field(gt=0, le=600)
    cmimi: float = Field(ge=0, description="Çmimi te punëtoret")
    cmimi_kryesore: float = Field(ge=0, description="Çmimi te artistja kryesore")
    foto: Optional[str] = Field(default=None, max_length=1_500_000)


class Staf(BaseModel):
    emri: str = Field(min_length=2)
    roli: Literal["kryesore", "punetore"] = "punetore"
    telefoni: Optional[str] = None
    ngjyra: str = "#9c2f5a"
    foto: Optional[str] = Field(default=None, max_length=400_000)
    aktive: bool = True
    pershkrimi: Optional[str] = Field(default=None, max_length=600, description="Për çka vlen / specialitetet")


class CmimStafi(BaseModel):
    sherbimi_id: int
    cmimi: Optional[float] = Field(default=None, ge=0)   # bosh = çmimi bazë
    kryen: bool = True


class Termin(BaseModel):
    klienti: str = Field(min_length=2)
    telefoni: Optional[str] = None
    sherbimi_id: int
    data: date
    ora: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    niveli: Niveli = "kushdo"
    stafi_id: Optional[int] = None
    ndaj_grupin: bool = False
    kohezgjatja: Optional[int] = Field(default=None, gt=0, le=900)
    cmimi: Optional[float] = Field(default=None, ge=0)
    kapari: float = Field(default=0, ge=0)
    vendi: str = "salon"
    adresa: Optional[str] = None
    persona: int = Field(default=1, ge=1, le=30)
    shenime: Optional[str] = None
    statusi: str = "konfirmuar"


class Cilesime(BaseModel):
    emri_salonit: str = Field(min_length=2)
    ora_hapjes: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    ora_mbylljes: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    ora_hershme: str = Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    shtesa_hershme: float = Field(ge=0)
    hapi_minuta: int = Field(ge=10, le=60)
    foto_kopertine: Optional[str] = Field(default="", max_length=2_000_000)


def _valido_bazen(c, t: Termin, cil: dict, studio_id: int):
    if t.statusi not in STATUSET:
        raise HTTPException(400, "Status i pavlefshëm")
    if t.vendi not in VENDET:
        raise HTTPException(400, "Vend i pavlefshëm")
    s = c.execute("SELECT * FROM sherbimet WHERE id=? AND studio_id=?", (t.sherbimi_id, studio_id)).fetchone()
    if not s:
        raise HTTPException(404, "Shërbimi nuk ekziston")
    if _min(t.ora) < _min(cil["ora_hapjes"]):
        raise HTTPException(400, f"Salloni hapet në {cil['ora_hapjes']}")
    return s


def _gabim_pa_staf(c, s, t: Termin, cil):
    """409 me disa orare alternative të lira."""
    alternativa = [
        o["ora"] for o in _llogarit_oraret(c, s, t.data.isoformat(), t.persona, t.niveli,
                                           t.stafi_id, t.ndaj_grupin, cil)
        if o["te_lira"] > 0
    ]
    afer = sorted(alternativa, key=lambda o: abs(_min(o) - _min(t.ora)))[:6]
    kur = f"më {t.data.strftime('%d.%m')} në {t.ora}"
    mesazh = {
        "kryesore": f"Artistja kryesore nuk është e lirë {kur}.",
        "punetore": f"Nuk ka asnjë punëtore të lirë {kur}.",
    }.get(t.niveli, f"I gjithë stafi është i zënë {kur}.")
    if t.stafi_id:
        mesazh = f"Stafi i zgjedhur nuk është i lirë më {t.data.strftime('%d.%m')} në {t.ora}."
    raise HTTPException(409, {"mesazhi": mesazh, "alternativa": sorted(afer)})


# ---------------------------------------------------------------- Llogaritë & lejet

ROLET_PERDORUESIT = {"admin", "kryesore", "punetore"}
MENAXHERE = {"admin", "kryesore"}


def perdoruesi(authorization: Optional[str] = Header(default=None)) -> dict:
    """Kërkon një sesion të vlefshëm (Authorization: Bearer <token>)."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Duhet të hysh në llogari")
    th = siguria.hash_token(authorization[7:])
    with db() as c:
        r = c.execute(
            """SELECT p.*, s.skadon FROM sesionet s JOIN perdoruesit p ON p.id = s.perdoruesi_id
               WHERE s.token_hash=?""", (th,)
        ).fetchone()
        if not r or siguria.ka_skaduar(r["skadon"]):
            c.execute("DELETE FROM sesionet WHERE token_hash=?", (th,))
            raise HTTPException(401, "Sesioni ka skaduar. Hyr përsëri.")
        if r["statusi"] != "aktiv":
            raise HTTPException(403, "Llogaria jote nuk është aktive")
        u = dict(r)
        u.pop("fjalekalimi", None)
        return u


def menaxhere(u: dict = Depends(perdoruesi)) -> dict:
    if u["roli"] not in MENAXHERE:
        raise HTTPException(403, "Kjo pjesë është vetëm për kryesoren dhe administratoren")
    return u


def eshte_punetore(u: dict) -> bool:
    return u["roli"] not in MENAXHERE


def stafi_im(u: dict) -> int:
    """Për punëtoret: ID-ja e stafit të lidhur me llogarinë."""
    if not u.get("stafi_id"):
        raise HTTPException(403, "Llogaria jote ende nuk është lidhur me stafin. Kontakto administratoren.")
    return u["stafi_id"]


def kontrollo_termin(c, u: dict, tid: int) -> sqlite3.Row:
    r = c.execute("SELECT * FROM terminet WHERE id=? AND studio_id=?", (tid, u["studio_id"])).fetchone()
    if not r:
        raise HTTPException(404, "Termini nuk u gjet")
    if eshte_punetore(u) and r["stafi_id"] != stafi_im(u):
        raise HTTPException(403, "Ky termin nuk është i yti")
    return r


def _perdoruesi_publik(r) -> dict:
    d = dict(r)
    d.pop("fjalekalimi", None)
    return d


class Regjistrim(BaseModel):
    emri: str = Field(min_length=2, max_length=80)
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$", max_length=120)
    fjalekalimi: str = Field(min_length=8, max_length=128)
    menyra: Literal["krijo", "bashkohu"] = "krijo"
    emri_studios: Optional[str] = Field(default=None, max_length=80)   # kur krijon studio
    kodi_studios: Optional[str] = Field(default=None, max_length=12)   # kur bashkohet
    roli: Literal["admin", "kryesore", "punetore"] = "punetore"
    punoj_me_kliente: bool = False   # administratorja që punon edhe vetë me kliente


class Hyrje(BaseModel):
    email: str
    fjalekalimi: str


class KerkeseKodi(BaseModel):
    email: str


class Rivendosje(BaseModel):
    email: str
    kodi: str = Field(pattern=r"^\d{6}$")
    fjalekalimi: str = Field(min_length=8, max_length=128)


class NdryshimFjalekalimi(BaseModel):
    i_vjetri: str
    i_riu: str = Field(min_length=8, max_length=128)


class NdryshimPerdoruesi(BaseModel):
    roli: Literal["admin", "kryesore", "punetore"]
    statusi: Literal["aktiv", "ne_pritje", "joaktiv"]
    stafi_id: Optional[int] = None   # -1 = krijo profil të ri në staf me emrin e saj


class Profili(BaseModel):
    telefoni: Optional[str] = Field(default=None, max_length=40)
    pershkrimi: Optional[str] = Field(default=None, max_length=600)


def _krijo_sesion(c, uid: int) -> str:
    token = siguria.token_i_ri()
    c.execute("DELETE FROM sesionet WHERE skadon < ?", (datetime.now().isoformat(timespec="seconds"),))
    c.execute("INSERT INTO sesionet VALUES (?,?,?)",
              (siguria.hash_token(token), uid, siguria.skadon_pas(dite=siguria.SESIONI_DITE)))
    return token


def _krijo_staf_per(c, studio_id: int, emri: str, roli: str) -> int:
    n = c.execute("SELECT COUNT(*) FROM stafi WHERE studio_id=?", (studio_id,)).fetchone()[0]
    return c.execute(
        "INSERT INTO stafi (emri, roli, ngjyra, aktive, studio_id) VALUES (?,?,?,1,?)",
        (emri.strip(), "kryesore" if roli in MENAXHERE else "punetore", NGJYRAT_STAFIT[n % len(NGJYRAT_STAFIT)], studio_id),
    ).lastrowid


@app.post("/api/auth/regjistrohu", status_code=201)
def regjistrohu(r: Regjistrim):
    """
    Dy mënyra:
    - "krijo": krijon studio të re; personi zgjedh nëse është administratore apo artiste kryesore
      dhe hyn menjëherë (është pronarja e studios).
    - "bashkohu": me kodin e studios; zgjedh punëtore ose artiste kryesore dhe pret aprovimin.
    """
    email = r.email.strip().lower()
    tani = datetime.now().isoformat(timespec="seconds")
    with db() as c:
        if c.execute("SELECT 1 FROM perdoruesit WHERE email=?", (email,)).fetchone():
            raise HTTPException(409, "Ky email është i regjistruar. Provo të hysh ose përdor “Harrova fjalëkalimin”.")
        if r.menyra == "krijo":
            if not r.emri_studios or len(r.emri_studios.strip()) < 2:
                raise HTTPException(400, "Shkruaj emrin e studios")
            if r.roli not in MENAXHERE:
                raise HTTPException(400, "Kush krijon studion është administratore ose artiste kryesore")
            sid = krijo_studio(c, r.emri_studios)
            stafi_id = _krijo_staf_per(c, sid, r.emri, "kryesore") if (r.roli == "kryesore" or r.punoj_me_kliente) else None
            uid = c.execute(
                """INSERT INTO perdoruesit (emri, email, fjalekalimi, roli, statusi, stafi_id, krijuar, studio_id, pronare)
                   VALUES (?,?,?,?, 'aktiv', ?,?,?, 1)""",
                (r.emri.strip(), email, siguria.hash_fjalekalimi(r.fjalekalimi), r.roli, stafi_id, tani, sid),
            ).lastrowid
            return {"token": _krijo_sesion(c, uid), "perdoruesi": _une_plote(c, uid)}

        studio = c.execute("SELECT * FROM studiot WHERE kodi=?", ((r.kodi_studios or "").strip().upper(),)).fetchone()
        if not studio:
            raise HTTPException(404, "Ky kod studioje nuk ekziston. Kërkoja kodin administratores së studios.")
        if r.roli not in ("kryesore", "punetore"):
            raise HTTPException(400, "Zgjidh: punëtore ose artiste kryesore")
        c.execute(
            """INSERT INTO perdoruesit (emri, email, fjalekalimi, roli, statusi, krijuar, studio_id)
               VALUES (?,?,?,?, 'ne_pritje', ?,?)""",
            (r.emri.strip(), email, siguria.hash_fjalekalimi(r.fjalekalimi), r.roli, tani, studio["id"]),
        )
        return {"ne_pritje": True,
                "mesazhi": f"Kërkesa u dërgua te “{studio['emri']}”. Kur administratorja ta aprovojë, mund të hysh."}


def _une_plote(c, uid: int) -> dict:
    u = _perdoruesi_publik(c.execute("SELECT * FROM perdoruesit WHERE id=?", (uid,)).fetchone())
    st = c.execute("SELECT * FROM studiot WHERE id=?", (u["studio_id"],)).fetchone()
    u["studio"] = {"id": st["id"], "emri": st["emri"], **({"kodi": st["kodi"]} if u["roli"] in MENAXHERE else {})}
    return u


@app.post("/api/auth/hyr")
def hyr(h: Hyrje):
    email = h.email.strip().lower()
    if siguria.eshte_bllokuar(email):
        raise HTTPException(429, "Shumë prova të gabuara. Provo përsëri pas 5 minutash.")
    with db() as c:
        r = c.execute("SELECT * FROM perdoruesit WHERE email=?", (email,)).fetchone()
        if not r or not siguria.verifiko_fjalekalimin(h.fjalekalimi, r["fjalekalimi"]):
            siguria.regjistro_deshtim(email)
            raise HTTPException(401, "Email-i ose fjalëkalimi është i gabuar")
        if r["statusi"] == "ne_pritje":
            raise HTTPException(403, "Llogaria jote pret aprovimin e administratores.")
        if r["statusi"] != "aktiv":
            raise HTTPException(403, "Llogaria jote është çaktivizuar. Kontakto administratoren.")
        siguria.pastro_deshtimet(email)
        return {"token": _krijo_sesion(c, r["id"]), "perdoruesi": _une_plote(c, r["id"])}


@app.get("/api/auth/une")
def une(u: dict = Depends(perdoruesi)):
    with db() as c:
        return _une_plote(c, u["id"])


@app.post("/api/studio/kodi-ri")
def kod_i_ri_studioje(u: dict = Depends(menaxhere)):
    """Krijon kod të ri bashkimi (i vjetri nuk vlen më)."""
    with db() as c:
        while True:
            kodi = _kod_studioje()
            if not c.execute("SELECT 1 FROM studiot WHERE kodi=?", (kodi,)).fetchone():
                break
        c.execute("UPDATE studiot SET kodi=? WHERE id=?", (kodi, u["studio_id"]))
    return {"kodi": kodi}


@app.post("/api/auth/dil")
def dil(authorization: Optional[str] = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        with db() as c:
            c.execute("DELETE FROM sesionet WHERE token_hash=?", (siguria.hash_token(authorization[7:]),))
    return {"ok": True}


@app.post("/api/auth/harrova")
def harrova(k: KerkeseKodi):
    """
    Krijon kod 6-shifror. Dërgohet me email nëse SMTP është konfiguruar; përndryshe
    administratorja e sheh kërkesën te Përdoruesit dhe ia jep kodin (p.sh. me WhatsApp).
    Përgjigjja është e njëjtë edhe kur email-i nuk ekziston (që të mos zbulohen llogaritë).
    """
    pergjigje = {"mesazhi": "Nëse ky email ka llogari, kodi u krijua. Kontrollo email-in ose kërkoje te administratorja."}
    email = k.email.strip().lower()
    with db() as c:
        r = c.execute("SELECT * FROM perdoruesit WHERE email=?", (email,)).fetchone()
        if not r:
            return pergjigje
        kodi = siguria.kod_i_ri()
        c.execute("INSERT OR REPLACE INTO rivendosjet VALUES (?,?,?,0,?)",
                  (r["id"], siguria.hash_token(kodi), siguria.skadon_pas(minuta=siguria.KODI_MINUTA),
                   datetime.now().isoformat(timespec="seconds")))
        salloni = cilesimet(c, r["studio_id"]).get("emri_salonit") or "Studio"
    if not siguria.dergo_kodin_me_email(email, r["emri"], kodi, salloni):
        print(f"[RIVENDOSJE] Kodi për {email}: {kodi} (vlen {siguria.KODI_MINUTA} min)", flush=True)
    return pergjigje


@app.post("/api/auth/rivendos")
def rivendos(rv: Rivendosje):
    email = rv.email.strip().lower()
    gabim = HTTPException(400, "Kodi është i gabuar ose ka skaduar")
    with db() as c:
        u = c.execute("SELECT * FROM perdoruesit WHERE email=?", (email,)).fetchone()
        if not u:
            raise gabim
        k = c.execute("SELECT * FROM rivendosjet WHERE perdoruesi_id=?", (u["id"],)).fetchone()
        if not k or siguria.ka_skaduar(k["skadon"]) or k["provat"] >= siguria.KODI_PROVA_MAKS:
            raise gabim
        if siguria.hash_token(rv.kodi) != k["kodi_hash"]:
            c.execute("UPDATE rivendosjet SET provat = provat + 1 WHERE perdoruesi_id=?", (u["id"],))
            raise gabim
        c.execute("UPDATE perdoruesit SET fjalekalimi=? WHERE id=?",
                  (siguria.hash_fjalekalimi(rv.fjalekalimi), u["id"]))
        c.execute("DELETE FROM rivendosjet WHERE perdoruesi_id=?", (u["id"],))
        c.execute("DELETE FROM sesionet WHERE perdoruesi_id=?", (u["id"],))  # dil nga pajisjet e tjera
    siguria.pastro_deshtimet(email)
    return {"mesazhi": "Fjalëkalimi u ndryshua. Tani mund të hysh."}


@app.put("/api/auth/fjalekalimi")
def ndrysho_fjalekalimin(n: NdryshimFjalekalimi, u: dict = Depends(perdoruesi)):
    with db() as c:
        r = c.execute("SELECT fjalekalimi FROM perdoruesit WHERE id=?", (u["id"],)).fetchone()
        if not siguria.verifiko_fjalekalimin(n.i_vjetri, r["fjalekalimi"]):
            raise HTTPException(400, "Fjalëkalimi i tanishëm është i gabuar")
        c.execute("UPDATE perdoruesit SET fjalekalimi=? WHERE id=?", (siguria.hash_fjalekalimi(n.i_riu), u["id"]))
    return {"mesazhi": "Fjalëkalimi u ndryshua"}


@app.put("/api/profili")
def ndrysho_profilin(pr: Profili, u: dict = Depends(perdoruesi)):
    """Secila mund të ndryshojë telefonin dhe “për çka vlen” te profili i saj i stafit."""
    sid = stafi_im(u)
    with db() as c:
        c.execute("UPDATE stafi SET telefoni=?, pershkrimi=? WHERE id=?", (pr.telefoni, pr.pershkrimi, sid))
    return {"ok": True}


@app.get("/api/perdoruesit")
def lista_perdoruesve(u: dict = Depends(menaxhere)):
    with db() as c:
        return [
            {**_perdoruesi_publik(r), "kerkoi_kod": bool(r["kerkuar"]) and not siguria.ka_skaduar(r["skadon"])
             if r["skadon"] else False}
            for r in c.execute(
                """SELECT p.*, st.emri AS stafi_emri, st.ngjyra AS stafi_ngjyra, rv.kerkuar, rv.skadon
                   FROM perdoruesit p LEFT JOIN stafi st ON st.id = p.stafi_id
                   LEFT JOIN rivendosjet rv ON rv.perdoruesi_id = p.id
                   WHERE p.studio_id=?
                   ORDER BY CASE p.statusi WHEN 'ne_pritje' THEN 0 ELSE 1 END, p.id""", (u["studio_id"],)
            )
        ]


@app.put("/api/perdoruesit/{pid}")
def ndrysho_perdoruesin(pid: int, n: NdryshimPerdoruesi, u: dict = Depends(menaxhere)):
    with db() as c:
        r = c.execute("SELECT * FROM perdoruesit WHERE id=? AND studio_id=?", (pid, u["studio_id"])).fetchone()
        if not r:
            raise HTTPException(404, "Nuk u gjet")
        if pid == u["id"]:
            # Vetes: mund të zgjedhë administratore ↔ kryesore dhe lidhjen me stafin, jo statusin
            if n.statusi != "aktiv" or n.roli not in MENAXHERE:
                raise HTTPException(400, "Nuk mund ta çaktivizosh veten ose ta bësh veten punëtore")
        elif r["pronare"]:
            raise HTTPException(403, "Pronarja e studios mund ta ndryshojë vetëm veten")
        if n.roli == "admin" and r["roli"] != "admin" and not (u["roli"] == "admin" or u["pronare"]):
            raise HTTPException(403, "Vetëm administratorja ose pronarja mund të bëjë dikë administratore")
        if n.stafi_id == -1:
            n.stafi_id = _krijo_staf_per(c, u["studio_id"], r["emri"], n.roli)
        if n.roli == "punetore" and n.statusi == "aktiv" and not n.stafi_id:
            raise HTTPException(400, "Lidhe punëtoren me një person nga stafi, që të shohë terminet e veta")
        if n.stafi_id and not c.execute(
            "SELECT 1 FROM stafi WHERE id=? AND studio_id=?", (n.stafi_id, u["studio_id"])
        ).fetchone():
            raise HTTPException(404, "Ky person i stafit nuk ekziston")
        c.execute("UPDATE perdoruesit SET roli=?, statusi=?, stafi_id=? WHERE id=?",
                  (n.roli, n.statusi, n.stafi_id, pid))
        if n.statusi != "aktiv":
            c.execute("DELETE FROM sesionet WHERE perdoruesi_id=?", (pid,))
        return {"ok": True}


@app.post("/api/perdoruesit/{pid}/kodi")
def gjenero_kodin(pid: int, u: dict = Depends(menaxhere)):
    """Administratorja krijon kod rivendosjeje për t'ia dhënë punëtores (p.sh. me WhatsApp)."""
    with db() as c:
        r = c.execute("SELECT * FROM perdoruesit WHERE id=? AND studio_id=?", (pid, u["studio_id"])).fetchone()
        if not r:
            raise HTTPException(404, "Nuk u gjet")
        if r["pronare"] and pid != u["id"]:
            raise HTTPException(403, "Pronarja e rivendos vetë fjalëkalimin")
        kodi = siguria.kod_i_ri()
        c.execute("INSERT OR REPLACE INTO rivendosjet VALUES (?,?,?,0,?)",
                  (pid, siguria.hash_token(kodi), siguria.skadon_pas(minuta=siguria.KODI_MINUTA), ""))
        return {"kodi": kodi, "email": r["email"], "vlen_minuta": siguria.KODI_MINUTA}


@app.delete("/api/perdoruesit/{pid}")
def fshi_perdoruesin(pid: int, u: dict = Depends(menaxhere)):
    if pid == u["id"]:
        raise HTTPException(400, "Nuk mund ta fshish llogarinë tënde")
    with db() as c:
        r = c.execute("SELECT * FROM perdoruesit WHERE id=? AND studio_id=?", (pid, u["studio_id"])).fetchone()
        if not r:
            raise HTTPException(404, "Nuk u gjet")
        if r["pronare"]:
            raise HTTPException(403, "Pronarja e studios nuk mund të fshihet")
        c.execute("DELETE FROM perdoruesit WHERE id=?", (pid,))
    return {"ok": True}


# ---------------------------------------------------------------- Cilësimet


@app.get("/api/cilesimet")
def merr_cilesimet(u: dict = Depends(perdoruesi)):
    with db() as c:
        return cilesimet(c, u["studio_id"])


@app.put("/api/cilesimet")
def ruaj_cilesimet(cl: Cilesime, u: dict = Depends(menaxhere)):
    if _min(cl.ora_mbylljes) <= _min(cl.ora_hapjes):
        raise HTTPException(400, "Ora e mbylljes duhet të jetë pas orës së hapjes")
    with db() as c:
        for k, v in cl.model_dump().items():
            if k == "emri_salonit":
                c.execute("UPDATE studiot SET emri=? WHERE id=?", (v.strip(), u["studio_id"]))
                continue
            c.execute("INSERT OR REPLACE INTO cilesimet_studios VALUES (?,?,?)",
                      (u["studio_id"], k, "" if v is None else str(v)))
        return cilesimet(c, u["studio_id"])


# ---------------------------------------------------------------- Stafi


@app.get("/api/stafi")
def lista_stafit(u: dict = Depends(perdoruesi)):
    """Menaxheret shohin gjithë stafin; punëtorja vetëm veten."""
    sot = date.today().isoformat()
    ku = f" WHERE studio_id={int(u['studio_id'])}" + (f" AND id={int(stafi_im(u))}" if eshte_punetore(u) else "")
    with db() as c:
        lista = []
        for r in c.execute(f"SELECT * FROM stafi{ku} ORDER BY aktive DESC, CASE roli WHEN 'kryesore' THEN 0 ELSE 1 END, id"):
            d = dict(r)
            st = c.execute(
                """SELECT COUNT(*) n, COALESCE(SUM(cmimi),0) shuma,
                          SUM(CASE WHEN data=? THEN 1 ELSE 0 END) sot,
                          SUM(CASE WHEN data>=? THEN 1 ELSE 0 END) ardhshme
                   FROM terminet WHERE stafi_id=? AND statusi!='anuluar'""",
                (sot, sot, d["id"]),
            ).fetchone()
            d.update(termine=st["n"], te_ardhura=st["shuma"], sot=st["sot"] or 0, te_ardhshme=st["ardhshme"] or 0)
            d["cmimet"] = {
                str(x["sherbimi_id"]): {"cmimi": x["cmimi"], "kryen": bool(x["kryen"])}
                for x in c.execute("SELECT * FROM cmimet_stafit WHERE stafi_id=?", (d["id"],))
            }
            d["aktive"] = bool(d["aktive"])
            lista.append(d)
        return lista


@app.post("/api/stafi", status_code=201)
def shto_staf(s: Staf, u: dict = Depends(menaxhere)):
    with db() as c:
        cur = c.execute(
            "INSERT INTO stafi (emri, roli, telefoni, ngjyra, foto, aktive, pershkrimi, studio_id) VALUES (?,?,?,?,?,?,?,?)",
            (s.emri.strip(), s.roli, s.telefoni, s.ngjyra, s.foto, int(s.aktive), s.pershkrimi, u["studio_id"]),
        )
        return {"id": cur.lastrowid, **s.model_dump()}


@app.put("/api/stafi/{sid}")
def ndrysho_staf(sid: int, s: Staf, u: dict = Depends(menaxhere)):
    with db() as c:
        cur = c.execute(
            "UPDATE stafi SET emri=?, roli=?, telefoni=?, ngjyra=?, foto=?, aktive=?, pershkrimi=? WHERE id=? AND studio_id=?",
            (s.emri.strip(), s.roli, s.telefoni, s.ngjyra, s.foto, int(s.aktive), s.pershkrimi, sid, u["studio_id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "Nuk u gjet")
        return {"id": sid, **s.model_dump()}


@app.put("/api/stafi/{sid}/cmimet")
def ruaj_cmimet_stafit(sid: int, cmimet: list[CmimStafi], u: dict = Depends(menaxhere)):
    """Çmimi i vet dhe a e bën secilin shërbim ky person."""
    with db() as c:
        if not c.execute("SELECT 1 FROM stafi WHERE id=? AND studio_id=?", (sid, u["studio_id"])).fetchone():
            raise HTTPException(404, "Nuk u gjet")
        te_mia = {r["id"] for r in c.execute("SELECT id FROM sherbimet WHERE studio_id=?", (u["studio_id"],))}
        cmimet = [x for x in cmimet if x.sherbimi_id in te_mia]
        for x in cmimet:
            if x.cmimi is None and x.kryen:
                c.execute("DELETE FROM cmimet_stafit WHERE stafi_id=? AND sherbimi_id=?", (sid, x.sherbimi_id))
            else:
                c.execute(
                    "INSERT OR REPLACE INTO cmimet_stafit (stafi_id, sherbimi_id, cmimi, kryen) VALUES (?,?,?,?)",
                    (sid, x.sherbimi_id, x.cmimi, int(x.kryen)),
                )
        return {"ruajtur": len(cmimet)}


@app.delete("/api/stafi/{sid}")
def fshi_staf(sid: int, u: dict = Depends(menaxhere)):
    with db() as c:
        if not c.execute("SELECT 1 FROM stafi WHERE id=? AND studio_id=?", (sid, u["studio_id"])).fetchone():
            raise HTTPException(404, "Nuk u gjet")
        if c.execute("SELECT 1 FROM terminet WHERE stafi_id=?", (sid,)).fetchone():
            c.execute("UPDATE stafi SET aktive=0 WHERE id=?", (sid,))
            return {"mesazhi": "Ka termine, prandaj u çaktivizua (nuk u fshi)."}
        c.execute("DELETE FROM stafi WHERE id=?", (sid,))
        return {"mesazhi": "U fshi"}


# ---------------------------------------------------------------- Shërbimet


@app.get("/api/sherbimet")
def lista_sherbimeve(u: dict = Depends(perdoruesi)):
    with db() as c:
        return [dict(r) for r in c.execute(
            "SELECT * FROM sherbimet WHERE studio_id=? ORDER BY kategoria, cmimi_kryesore DESC", (u["studio_id"],))]


@app.post("/api/sherbimet", status_code=201)
def shto_sherbim(s: Sherbim, u: dict = Depends(menaxhere)):
    with db() as c:
        if c.execute("SELECT 1 FROM sherbimet WHERE studio_id=? AND emri=?", (u["studio_id"], s.emri.strip())).fetchone():
            raise HTTPException(409, "Ky shërbim ekziston tashmë")
        cur = c.execute(
            "INSERT INTO sherbimet (emri, kategoria, kohezgjatja, cmimi, cmimi_kryesore, foto, studio_id) VALUES (?,?,?,?,?,?,?)",
            (s.emri.strip(), s.kategoria, s.kohezgjatja, s.cmimi, s.cmimi_kryesore, s.foto, u["studio_id"]),
        )
        return {"id": cur.lastrowid, **s.model_dump()}


@app.put("/api/sherbimet/{sid}")
def ndrysho_sherbim(sid: int, s: Sherbim, u: dict = Depends(menaxhere)):
    with db() as c:
        cur = c.execute(
            "UPDATE sherbimet SET emri=?, kategoria=?, kohezgjatja=?, cmimi=?, cmimi_kryesore=?, foto=? WHERE id=? AND studio_id=?",
            (s.emri, s.kategoria, s.kohezgjatja, s.cmimi, s.cmimi_kryesore, s.foto, sid, u["studio_id"]),
        )
        if cur.rowcount == 0:
            raise HTTPException(404, "Shërbimi nuk u gjet")
        return {"id": sid, **s.model_dump()}


@app.delete("/api/sherbimet/{sid}", status_code=204)
def fshi_sherbim(sid: int, u: dict = Depends(menaxhere)):
    with db() as c:
        if not c.execute("SELECT 1 FROM sherbimet WHERE id=? AND studio_id=?", (sid, u["studio_id"])).fetchone():
            raise HTTPException(404, "Shërbimi nuk u gjet")
        if c.execute("SELECT 1 FROM terminet WHERE sherbimi_id=?", (sid,)).fetchone():
            raise HTTPException(409, "Ky shërbim ka termine – nuk mund të fshihet")
        c.execute("DELETE FROM sherbimet WHERE id=?", (sid,))


# ---------------------------------------------------------------- Oraret e lira


def _llogarit_oraret(c, s, data: str, persona: int, niveli: str, stafi_id: Optional[int],
                     ndaj: bool, cil: dict, perjashto: tuple = ()):
    hapi = int(cil["hapi_minuta"])
    fund_dites = _min(cil["ora_mbylljes"])
    rezultati = []
    m = _min(cil["ora_hapjes"])
    kand = _kandidatet(c, niveli, stafi_id, s)
    zene = _zene(c, data, perjashto)
    while m < fund_dites:
        ora = _ora(m)
        plani = _ploto_planin(c, s, data, ora, persona, niveli, stafi_id, ndaj, perjashto=perjashto, cil=cil)
        zgjatja = max(p[2] for p in plani) if plani else s["kohezgjatja"] * persona
        te_lira = [x for x in kand if _eshte_e_lire(zene, x["id"], m, m + s["kohezgjatja"])]
        cmimi = sum(_cmimi_per_person(c, s, p[0]) * p[1] for p in plani) if plani else None
        shtesa = _shtesa_hershme(cil, ora, persona)
        rezultati.append({
            "ora": ora,
            "te_lira": len(te_lira) if plani else 0,
            "stafi": [p[0]["emri"] for p in plani] if plani else [],
            "mbaron": _ora(m + zgjatja),
            "cmimi": (cmimi + shtesa) if cmimi is not None else None,
            "hershme": shtesa > 0,
            "pas_mbylljes": m + zgjatja > fund_dites,
        })
        m += hapi
    return rezultati


@app.get("/api/oraret")
def oraret(
    data: date,
    sherbimi_id: int,
    persona: int = 1,
    niveli: Niveli = "kushdo",
    stafi_id: Optional[int] = None,
    ndaj_grupin: bool = False,
    perjashto_id: Optional[int] = None,
    u: dict = Depends(perdoruesi),
):
    """Të gjitha oraret e ditës (nga hapja deri në mbyllje) me sa staf janë të lirë."""
    if eshte_punetore(u):  # punëtorja sheh vetëm oraret e veta
        stafi_id, niveli, ndaj_grupin = stafi_im(u), "kushdo", False
    with db() as c:
        s = c.execute("SELECT * FROM sherbimet WHERE id=? AND studio_id=?", (sherbimi_id, u["studio_id"])).fetchone()
        if not s:
            raise HTTPException(404, "Shërbimi nuk ekziston")
        cil = cilesimet(c, u["studio_id"])
        perj = (perjashto_id,) if perjashto_id else ()
        return _llogarit_oraret(c, s, data.isoformat(), persona, niveli, stafi_id, ndaj_grupin, cil, perj)


@app.get("/api/cmimi")
def llogarit_cmimin(sherbimi_id: int, persona: int = 1, ora: str = "10:00", u: dict = Depends(menaxhere)):
    """Çmimi i këtij shërbimi te secili person i stafit (me shtesën e orës së hershme)."""
    with db() as c:
        s = c.execute("SELECT * FROM sherbimet WHERE id=? AND studio_id=?", (sherbimi_id, u["studio_id"])).fetchone()
        if not s:
            raise HTTPException(404, "Shërbimi nuk ekziston")
        shtesa = _shtesa_hershme(cilesimet(c, u["studio_id"]), ora, persona)
        return [
            {"stafi_id": st["id"], "emri": st["emri"], "kryen": _e_kryen(c, st["id"], s["id"]),
             "cmimi": _cmimi_per_person(c, s, st) * persona + shtesa}
            for st in (dict(r) for r in c.execute(
                "SELECT * FROM stafi WHERE aktive=1 AND studio_id=? ORDER BY id", (u["studio_id"],)))
        ]


# ---------------------------------------------------------------- Terminet


@app.get("/api/terminet")
def lista_termineve(
    nga: Optional[date] = None,
    deri: Optional[date] = None,
    stafi_id: Optional[int] = None,
    kerko: Optional[str] = None,
    u: dict = Depends(perdoruesi),
):
    sql = SELECT_TERMIN + " WHERE t.studio_id=?"
    p: list = [u["studio_id"]]
    if eshte_punetore(u):  # punëtorja sheh vetëm terminet e veta
        stafi_id = stafi_im(u)
    if nga:
        sql += " AND t.data >= ?"
        p.append(nga.isoformat())
    if deri:
        sql += " AND t.data <= ?"
        p.append(deri.isoformat())
    if stafi_id:
        sql += " AND t.stafi_id = ?"
        p.append(stafi_id)
    if kerko:
        sql += " AND (t.klienti LIKE ? OR t.telefoni LIKE ?)"
        p += [f"%{kerko}%", f"%{kerko}%"]
    sql += " ORDER BY t.data, t.ora, st.id"
    with db() as c:
        return [_termin_dict(r) for r in c.execute(sql, p)]


@app.get("/api/terminet/{tid}")
def merr_terminin(tid: int, u: dict = Depends(perdoruesi)):
    with db() as c:
        kontrollo_termin(c, u, tid)
        return _merr_termin(c, tid)


def _ruaj_planin(c, t: Termin, s, plani, cil, grupi=None, tid=None):
    """Ruan një ose më shumë termine (kur grupi ndahet mes stafit)."""
    shtesa_pp = _shtesa_hershme(cil, t.ora, 1)
    ids = []
    for staf, persona, zgjatja in plani:
        if t.cmimi is not None and len(plani) == 1:
            cmimi = t.cmimi
        else:
            cmimi = _cmimi_per_person(c, s, staf) * persona + shtesa_pp * persona
        shtesa = shtesa_pp * persona
        kapari = min(t.kapari, cmimi) if len(ids) == 0 else 0  # kapari regjistrohet te i pari
        vlerat = (
            t.klienti.strip(), t.telefoni, t.sherbimi_id, t.data.isoformat(), t.ora, zgjatja,
            cmimi, kapari, t.vendi, t.adresa, persona, t.shenime, t.statusi,
            staf["id"], staf["roli"], grupi, shtesa,
        )
        studio_id = s["studio_id"]
        if tid:
            c.execute(
                """UPDATE terminet SET klienti=?, telefoni=?, sherbimi_id=?, data=?, ora=?, kohezgjatja=?,
                   cmimi=?, kapari=?, vendi=?, adresa=?, persona=?, shenime=?, statusi=?,
                   stafi_id=?, niveli=?, grupi=?, shtesa=? WHERE id=?""",
                (*vlerat, tid),
            )
            ids.append(tid)
        else:
            cur = c.execute(
                """INSERT INTO terminet (klienti, telefoni, sherbimi_id, data, ora, kohezgjatja, cmimi,
                   kapari, vendi, adresa, persona, shenime, statusi, stafi_id, niveli, grupi, shtesa, krijuar, studio_id)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (*vlerat, datetime.now().isoformat(timespec="seconds"), studio_id),
            )
            ids.append(cur.lastrowid)
    return [_merr_termin(c, i) for i in ids]


@app.post("/api/terminet", status_code=201)
def shto_termin(t: Termin, lejo_perplasje: bool = False, u: dict = Depends(perdoruesi)):
    """
    Krijon terminin dhe e cakton automatikisht te stafi i lirë i nivelit të zgjedhur.
    Me `ndaj_grupin` një grup (p.sh. 6 shoqëruese) ndahet mes disa punëtoreve njëkohësisht.
    Punëtorja mund të shtojë termine vetëm për veten.
    """
    if eshte_punetore(u):
        t.stafi_id, t.niveli, t.ndaj_grupin = stafi_im(u), "kushdo", False
    with db() as c:
        cil = cilesimet(c, u["studio_id"])
        s = _valido_bazen(c, t, cil, u["studio_id"])
        plani = _ploto_planin(c, s, t.data.isoformat(), t.ora, t.persona, t.niveli, t.stafi_id,
                              t.ndaj_grupin, t.kohezgjatja, cil=cil)
        if not plani:
            if not lejo_perplasje:
                _gabim_pa_staf(c, s, t, cil)
            staf = _kandidatet(c, t.niveli, t.stafi_id, s)[0]
            plani = [(staf, t.persona, t.kohezgjatja or s["kohezgjatja"] * t.persona)]
        grupi = uuid.uuid4().hex[:8] if len(plani) > 1 else None
        return _ruaj_planin(c, t, s, plani, cil, grupi)


@app.put("/api/terminet/{tid}")
def ndrysho_termin(tid: int, t: Termin, lejo_perplasje: bool = False, u: dict = Depends(perdoruesi)):
    if eshte_punetore(u):
        t.stafi_id, t.niveli = stafi_im(u), "kushdo"
    with db() as c:
        ekziston = kontrollo_termin(c, u, tid)
        cil = cilesimet(c, u["studio_id"])
        s = _valido_bazen(c, t, cil, u["studio_id"])
        plani = _ploto_planin(c, s, t.data.isoformat(), t.ora, t.persona, t.niveli, t.stafi_id,
                              False, t.kohezgjatja, perjashto=(tid,), cil=cil)
        if not plani:
            if not lejo_perplasje:
                _gabim_pa_staf(c, s, t, cil)
            staf = _kandidatet(c, t.niveli, t.stafi_id, s)[0]
            plani = [(staf, t.persona, t.kohezgjatja or s["kohezgjatja"] * t.persona)]
        return _ruaj_planin(c, t, s, plani, cil, ekziston["grupi"], tid)[0]


@app.patch("/api/terminet/{tid}/statusi")
def ndrysho_statusin(tid: int, statusi: str, u: dict = Depends(perdoruesi)):
    if statusi not in STATUSET:
        raise HTTPException(400, "Status i pavlefshëm")
    with db() as c:
        kontrollo_termin(c, u, tid)
        c.execute("UPDATE terminet SET statusi=? WHERE id=?", (statusi, tid))
        return _merr_termin(c, tid)


@app.post("/api/terminet/{tid}/paguaj")
def paguaj_terminin(tid: int, u: dict = Depends(perdoruesi)):
    with db() as c:
        kontrollo_termin(c, u, tid)
        c.execute("UPDATE terminet SET kapari=cmimi, statusi='perfunduar' WHERE id=?", (tid,))
        return _merr_termin(c, tid)


@app.delete("/api/terminet/perfunduara")
def fshi_te_perfunduarat(perfshi_anuluara: bool = False, u: dict = Depends(menaxhere)):
    """Fshin përgjithmonë terminet e përfunduara (dhe sipas dëshirës të anuluarat)."""
    statuset = ("perfunduar", "anuluar") if perfshi_anuluara else ("perfunduar",)
    with db() as c:
        cur = c.execute(
            f"DELETE FROM terminet WHERE studio_id=? AND statusi IN ({','.join('?' * len(statuset))})",
            (u["studio_id"], *statuset)
        )
        return {"fshire": cur.rowcount}


@app.delete("/api/terminet/{tid}", status_code=204)
def fshi_termin(tid: int, u: dict = Depends(perdoruesi)):
    with db() as c:
        kontrollo_termin(c, u, tid)
        c.execute("DELETE FROM terminet WHERE id=?", (tid,))


# ---------------------------------------------------------------- Klientet


@app.get("/api/klientet")
def lista_klienteve(u: dict = Depends(perdoruesi)):
    ku, p = (("WHERE t.studio_id=? AND t.stafi_id=?", (u["studio_id"], stafi_im(u))) if eshte_punetore(u)
             else ("WHERE t.studio_id=?", (u["studio_id"],)))
    with db() as c:
        rreshtat = [_termin_dict(r) for r in c.execute(SELECT_TERMIN + f" {ku} ORDER BY t.data, t.ora", p)]
    sot = date.today().isoformat()
    klientet: dict = {}
    for t in rreshtat:
        celesi = (t["telefoni"] or "").replace(" ", "") or t["klienti"].strip().lower()
        k = klientet.setdefault(celesi, {
            "celesi": celesi, "emri": t["klienti"], "telefoni": t["telefoni"], "termine": 0,
            "shpenzuar": 0.0, "borxh": 0.0, "nuse": False, "i_ardhshmi": None, "historiku": [],
        })
        k["historiku"].append(t)
        if t["statusi"] == "anuluar":
            continue
        k["termine"] += 1
        k["shpenzuar"] += t["cmimi"]
        k["borxh"] += t["mbetja"] if t["statusi"] != "perfunduar" else 0
        k["nuse"] = k["nuse"] or t["kategoria"] == "nuse"
        if t["data"] >= sot and k["i_ardhshmi"] is None:
            k["i_ardhshmi"] = t["data"]
    return sorted(klientet.values(), key=lambda k: (-k["shpenzuar"], k["emri"]))


# ---------------------------------------------------------------- Statistikat


@app.get("/api/statistikat")
def statistikat(viti: int = Query(default_factory=lambda: date.today().year), u: dict = Depends(perdoruesi)):
    nga, deri = f"{viti}-06-01", f"{viti}-09-30"
    vetem = f" AND studio_id={int(u['studio_id'])}" + (f" AND stafi_id={int(stafi_im(u))}" if eshte_punetore(u) else "")
    with db() as c:
        rreshtat = [dict(r) for r in c.execute(
            SELECT_TERMIN + " WHERE t.data BETWEEN ? AND ? AND t.statusi!='anuluar'" + vetem.replace("studio_id", "t.studio_id").replace(" stafi_id", " t.stafi_id"),
            (nga, deri))]
        anuluar = c.execute(
            "SELECT COUNT(*) FROM terminet WHERE data BETWEEN ? AND ? AND statusi='anuluar'" + vetem, (nga, deri)
        ).fetchone()[0]

    muajt = {6: "Qershor", 7: "Korrik", 8: "Gusht", 9: "Shtator"}
    sipas_muajit = {m: {"termine": 0, "te_ardhura": 0.0} for m in muajt.values()}
    sipas_kategorise: dict = {}
    sipas_stafit: dict = {}
    for r in rreshtat:
        m = sipas_muajit[muajt[int(r["data"][5:7])]]
        m["termine"] += 1
        m["te_ardhura"] += r["cmimi"]
        k = sipas_kategorise.setdefault(r["kategoria"], {"termine": 0, "te_ardhura": 0.0})
        k["termine"] += 1
        k["te_ardhura"] += r["cmimi"]
        emri = r["stafi_emri"] or "Pa caktuar"
        st = sipas_stafit.setdefault(emri, {"termine": 0, "te_ardhura": 0.0, "ngjyra": r["stafi_ngjyra"], "roli": r["stafi_roli"]})
        st["termine"] += 1
        st["te_ardhura"] += r["cmimi"]

    return {
        "viti": viti,
        "gjithsej_termine": len(rreshtat),
        "nuse": sum(1 for r in rreshtat if r["kategoria"] == "nuse"),
        "te_ardhura_totale": round(sum(r["cmimi"] for r in rreshtat), 2),
        "kapari_marre": round(sum(r["kapari"] for r in rreshtat), 2),
        "per_tu_paguar": round(sum(r["cmimi"] - r["kapari"] for r in rreshtat if r["statusi"] != "perfunduar"), 2),
        "shtesa_hershme": round(sum(r["shtesa"] or 0 for r in rreshtat), 2),
        "anuluar": anuluar,
        "sipas_muajit": sipas_muajit,
        "sipas_kategorise": sipas_kategorise,
        "sipas_stafit": sipas_stafit,
    }


# ---------------------------------------------------------------- Të dhëna demo


@app.post("/api/demo")
def mbush_demo(u: dict = Depends(menaxhere)):
    with db() as c:
        if c.execute("SELECT COUNT(*) FROM terminet WHERE studio_id=?", (u["studio_id"],)).fetchone()[0] > 0:
            return {"shtuar": 0, "mesazhi": "Ka tashmë termine"}
    viti = date.today().year if date.today().month < 6 else date.today().year + 1
    shembuj = [
        ("Arta Krasniqi", "+383 44 123 456", "Paketa Nuse (Make-up + Flokë)", "06-14", "05:00", 1, "kryesore", False, 100, "shtepi", "Prishtinë, Dardania"),
        ("Shoqërueset e Artës", "+383 44 123 456", "Make-up Shoqëruese / Kumbara", "06-14", "05:00", 4, "punetore", True, 60, "shtepi", "Prishtinë, Dardania"),
        ("Blerta Hoxha", "+383 45 987 654", "Make-up i rregullt", "06-20", "17:00", 1, "punetore", False, 0, "salon", None),
        ("Donika Berisha", "+383 49 555 111", "Make-up Mbrëmje / Maturë", "06-21", "16:00", 1, "kryesore", False, 10, "salon", None),
        ("Elira Gashi", "+383 44 222 333", "Provë Nuse", "07-01", "12:00", 1, "kryesore", False, 20, "salon", None),
        ("Elira Gashi", "+383 44 222 333", "Paketa Nuse (Make-up + Flokë)", "07-19", "06:30", 1, "kryesore", False, 120, "hotel", "Hotel Emerald"),
        ("Fjolla Morina", "+383 48 444 777", "Make-up + Flokë", "07-19", "09:00", 1, "punetore", False, 0, "salon", None),
        ("Gresa Shala", "+383 43 666 888", "Make-up Synet / Fejesë", "08-03", "15:00", 1, "punetore", False, 15, "salon", None),
        ("Hana Rexhepi", "+383 44 999 000", "Make-up Nuse", "08-10", "07:00", 1, "kryesore", False, 70, "shtepi", "Ferizaj"),
        ("Ilirjana Kelmendi", "+383 45 111 222", "Flokë (modelim)", "08-16", "18:00", 1, "punetore", False, 0, "salon", None),
        ("Jeta Bytyqi", "+383 49 333 444", "Paketa Nuse (Make-up + Flokë)", "08-23", "04:30", 1, "kryesore", False, 100, "hotel", "Hotel Sirius"),
        ("Kaltrina Osmani", "+383 44 777 999", "Make-up i rregullt", "09-06", "11:00", 1, "kushdo", False, 0, "salon", None),
    ]
    with db() as c:
        sherb = {r["emri"]: r["id"] for r in c.execute("SELECT id, emri FROM sherbimet WHERE studio_id=?", (u["studio_id"],))}
    n = 0
    for emri, tel, sh, d, ora, persona, niveli, ndaj, kapari, vendi, adresa in shembuj:
        if sh not in sherb:
            continue
        try:
            shto_termin(Termin(klienti=emri, telefoni=tel, sherbimi_id=sherb[sh], data=f"{viti}-{d}", ora=ora,
                               persona=persona, niveli=niveli, ndaj_grupin=ndaj, kapari=kapari,
                               vendi=vendi, adresa=adresa), lejo_perplasje=True, u=u)
            n += 1
        except HTTPException:
            pass
    return {"shtuar": n, "viti": viti}
