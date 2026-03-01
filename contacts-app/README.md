# 📋 Contacts App – Application Multi-Tiers avec Docker Compose

Application web CRUD de gestion de contacts en architecture **3-tiers** entièrement dockerisée.

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        frontend-net                         │
│   ┌─────────────────┐       ┌──────────────────────────┐   │
│   │  Frontend        │──────▶│  Backend                 │   │
│   │  nginx:alpine    │       │  FastAPI (Python 3.12)   │   │
│   │  Port 8080:80    │       │  Port 8000               │   │
│   └─────────────────┘       └──────────┬───────────────┘   │
│                                        │   backend-net      │
│                              ┌─────────▼───────────────┐   │
│                              │  Database               │   │
│                              │  PostgreSQL 16.3        │   │
│                              │  Port 5432              │   │
│                              └─────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 📁 Arborescence

```
contacts-app/
├── docker-compose.yml
├── .env                          ← variables centralisées
├── .dockerignore
├── .gitignore
│
├── backend/
│   ├── Dockerfile                ← multi-stage build
│   ├── .dockerignore
│   ├── main.py                   ← FastAPI + psycopg2
│   └── requirements.txt
│
├── frontend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── nginx.conf
│   ├── index.html
│   ├── style.css
│   └── script.js
│
└── database/
    └── init.sql                  ← table + données de test
```

## 🚀 Lancement rapide

```bash
# 1. Cloner / décompresser le projet
cd contacts-app

# 2. (Optionnel) adapter les variables
cp .env .env.local   # puis éditez .env si besoin

# 3. Construire et démarrer
docker compose up --build

# 4. Ouvrir dans le navigateur
#    http://localhost:8080
```

### Démarrage en arrière-plan
```bash
docker compose up --build -d
docker compose logs -f   # suivre les logs
```

### Arrêt
```bash
docker compose down          # arrêter les conteneurs
docker compose down -v       # + supprimer le volume PostgreSQL
```

## 🔗 Endpoints API

| Méthode | Route                    | Description          |
|---------|--------------------------|----------------------|
| GET     | `/health`                | Health check         |
| GET     | `/api/contacts`          | Lister les contacts  |
| POST    | `/api/contacts`          | Créer un contact     |
| PUT     | `/api/contacts/{id}`     | Modifier un contact  |
| DELETE  | `/api/contacts/{id}`     | Supprimer un contact |

Documentation interactive Swagger : `http://localhost:8000/docs`

## ⚙️ Variables d'environnement (`.env`)

| Variable       | Valeur par défaut      | Description                    |
|----------------|------------------------|--------------------------------|
| `DB_NAME`      | `contacts_db`          | Nom de la base PostgreSQL      |
| `DB_USER`      | `contacts_user`        | Utilisateur PostgreSQL         |
| `DB_PASSWORD`  | `Str0ngP@ssw0rd!`      | Mot de passe PostgreSQL        |
| `DB_HOST`      | `database`             | Hostname du service DB         |
| `DB_PORT`      | `5432`                 | Port PostgreSQL                |
| `BACKEND_PORT` | `8000`                 | Port interne du backend        |
| `API_URL`      | `http://localhost:8000`| URL du backend vu du navigateur|

## 🛡️ Sécurité

- Tous les conteneurs tournent en utilisateur **non-root**
- Les réseaux sont segmentés (principe du moindre privilège) :
  - `frontend-net` : frontend ↔ backend uniquement
  - `backend-net`  : backend ↔ database uniquement
- Le frontend n'a pas accès direct à la base de données
- CORS activé côté backend

## 🩺 Health Checks

| Service  | Commande                         | Intervalle |
|----------|----------------------------------|------------|
| database | `pg_isready`                     | 10s        |
| backend  | `curl /health`                   | 30s        |
| frontend | `wget http://localhost/`         | 30s        |
