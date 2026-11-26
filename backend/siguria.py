"""
Siguria: llogaritë, fjalëkalimet, sesionet dhe kodet e rivendosjes.

- Fjalëkalimet ruhen vetëm si hash PBKDF2-SHA256 me kripë (salt) të rastësishme.
- Sesionet janë token të rastësishëm; në databazë ruhet vetëm hash-i i tyre.
- Kodet e rivendosjes janë 6 shifra, skadojnë pas 30 minutash dhe bllokohen pas 5 provave të gabuara.
"""
import hashlib
import hmac
import os
import secrets
import smtplib
import time
from datetime import datetime, timedelta
from email.message import EmailMessage

ITERACIONE = 240_000
SESIONI_DITE = 30
KODI_MINUTA = 30
KODI_PROVA_MAKS = 5

# Mbrojtje e thjeshtë kundër provave të shumta të hyrjes (në memorie)
_deshtimet: dict[str, list[float]] = {}
DESHTIME_MAKS = 5
BLLOKIMI_SEK = 5 * 60


def hash_fjalekalimi(fjalekalimi: str) -> str:
    kripa = secrets.token_bytes(16)
    h = hashlib.pbkdf2_hmac("sha256", fjalekalimi.encode(), kripa, ITERACIONE)
    return f"pbkdf2${ITERACIONE}${kripa.hex()}${h.hex()}"


def verifiko_fjalekalimin(fjalekalimi: str, ruajtur: str) -> bool:
    try:
        _, it, kripa, h = ruajtur.split("$")
        llogarit = hashlib.pbkdf2_hmac("sha256", fjalekalimi.encode(), bytes.fromhex(kripa), int(it))
        return hmac.compare_digest(llogarit.hex(), h)
    except (ValueError, AttributeError):
        return False


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def token_i_ri() -> str:
    return secrets.token_urlsafe(32)


def kod_i_ri() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def skadon_pas(dite: int = 0, minuta: int = 0) -> str:
    return (datetime.now() + timedelta(days=dite, minutes=minuta)).isoformat(timespec="seconds")


def ka_skaduar(skadon: str) -> bool:
    return datetime.fromisoformat(skadon) < datetime.now()


def eshte_bllokuar(email: str) -> bool:
    tani = time.time()
    provat = [t for t in _deshtimet.get(email, []) if tani - t < BLLOKIMI_SEK]
    _deshtimet[email] = provat
    return len(provat) >= DESHTIME_MAKS


def regjistro_deshtim(email: str) -> None:
    _deshtimet.setdefault(email, []).append(time.time())


def pastro_deshtimet(email: str) -> None:
    _deshtimet.pop(email, None)


def dergo_kodin_me_email(email: str, emri: str, kodi: str, salloni: str) -> bool:
    """
    Dërgon kodin me email vetëm nëse SMTP është konfiguruar me variabla mjedisi:
    SMTP_HOST, SMTP_PORT (587), SMTP_USER, SMTP_PASS, SMTP_FROM.
    Përndryshe kthen False (kodi e sheh administratorja te Përdoruesit).
    """
    host = os.environ.get("SMTP_HOST")
    if not host:
        return False
    msg = EmailMessage()
    msg["Subject"] = f"{salloni} – kodi për fjalëkalimin e ri"
    msg["From"] = os.environ.get("SMTP_FROM", os.environ.get("SMTP_USER", ""))
    msg["To"] = email
    msg.set_content(
        f"Përshëndetje {emri},\n\nKodi yt për të vendosur fjalëkalim të ri është: {kodi}\n"
        f"Vlen {KODI_MINUTA} minuta. Nëse nuk e ke kërkuar ti, injoroje këtë email.\n\n{salloni}"
    )
    try:
        with smtplib.SMTP(host, int(os.environ.get("SMTP_PORT", "587")), timeout=10) as s:
            s.starttls()
            if os.environ.get("SMTP_USER"):
                s.login(os.environ["SMTP_USER"], os.environ.get("SMTP_PASS", ""))
            s.send_message(msg)
        return True
    except (OSError, smtplib.SMTPException):
        return False
