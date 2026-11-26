# Studio Termine 💄

Aplikacion për studiot e make-up & flokëve – terminet për nuse, shoqëruese, make-up të rregullt, flokë dhe evente.
**Shumë studio në një aplikacion:** secila me emrin, stafin, çmimet dhe terminet e veta (të ndara plotësisht).

**Backend:** Python (FastAPI + SQLite) · **Frontend:** React (Vite)

## Si ta nisësh

Terminali 1 – backend:
```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn main:app --reload --port 8000
```

Terminali 2 – frontend:
```bash
cd frontend
npm install
npm run dev
```

Hape http://localhost:5173 në Chrome. Dokumentimi i API-së: http://localhost:8000/docs

## Llogaritë dhe qasja
- **Regjistrohu → "Krijo studion time"**: shkruan emrin e studios dhe zgjedh **Administratore** ose **Artiste kryesore**.
  Je pronarja e studios dhe hyn menjëherë.
- **Regjistrohu → "Bashkohu me një studio"**: shkruan **kodin e studios** (e gjen administratorja te Përdoruesit) dhe zgjedh
  **Punëtore** ose **Artiste kryesore**. Pret aprovimin; administratorja mund t'i krijojë profilin në staf me një klikim.
- **Administratorja & Kryesorja** shohin dhe ndryshojnë gjithçka në studion e tyre. **Punëtorja** sheh vetëm terminet,
  klientet dhe statistikat e veta. Askush nuk sheh të dhënat e një studioje tjetër.
- Pronarja mund ta ndryshojë rolin e saj (administratore ↔ kryesore) te Përdoruesit; askush tjetër nuk e prek llogarinë e saj.
- **Harrova fjalëkalimin**: kodi 6-shifror (30 min) nga administratorja ("Kod") ose me email (variablat `SMTP_*`).
- Fjalëkalimet ruhen vetëm si hash (PBKDF2); pas 5 provave të gabuara hyrja bllokohet 5 minuta.

## Çka bën
- **Orari 04:00–22:00** (ndryshohet te Cilësimet) – nuset mund të fillojnë që në agim
- **Stafi**: artistja kryesore + punëtoret, me foto, ngjyrë dhe statistika
- **Sa më shumë staf, aq më shumë kliente njëkohësisht.** Kur të gjitha janë të zëna, ai orar shfaqet *i zënë*
- **Çmimi i secilës**: çdo punëtore ka çmimin e vet për çdo shërbim (ose çmimin bazë), dhe zgjedh cilat shërbime i bën
- **"Për çka vlen"**: përshkrim i specialiteteve të secilës, që shihet gjatë rezervimit
- **Çdo vit**: kalendari dhe statistikat punojnë për 2027, 2028 e më tej
- **Caktim automatik**: "Kushdo e lirë" e jep terminin te personi i lirë me çmimin më të ulët
- **Grupet ndahen mes stafit** (p.sh. 4 shoqëruese → 2 punëtore paralelisht = mbarojnë më shpejt)
- **Shtesë për orë të hershme** (p.sh. +10 €/person para 07:00) – praktikë e zakonshme te artistet
- **Kalendari me pamje sipas stafit**: një kolonë për secilën, kliko në kolonë për termin të ri
- **Fshi të përfunduarat** (faqja Terminet) – pastron terminet e kryera me një klikim (me konfirmim), ose fshi një nga një
- Paneli, klientet me historik, kujtesë në WhatsApp, "U pagua", statistikat e sezonit, tema e errët

Të dhënat ruhen në `backend/termine.db` (SQLite). Kopjet e versioneve të vjetra: `backend/termine-backup-*.db`.
