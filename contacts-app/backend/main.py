import os
import logging
from contextlib import asynccontextmanager

import psycopg2
import psycopg2.extras
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------
DB_CONFIG = {
    "host":     os.environ["DB_HOST"],
    "port":     int(os.environ.get("DB_PORT", 5432)),
    "dbname":   os.environ["DB_NAME"],
    "user":     os.environ["DB_USER"],
    "password": os.environ["DB_PASSWORD"],
}


def get_conn():
    return psycopg2.connect(**DB_CONFIG)


def init_db():
    """Ensure the contacts table exists (idempotent)."""
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS contacts (
                    id      SERIAL PRIMARY KEY,
                    nom     VARCHAR(100) NOT NULL,
                    email   VARCHAR(150) NOT NULL UNIQUE,
                    telephone VARCHAR(20) NOT NULL
                );
            """)
        conn.commit()
    logger.info("Database ready.")


# ---------------------------------------------------------------------------
# Lifespan
# ---------------------------------------------------------------------------
@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------
app = FastAPI(title="Contacts API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------
class ContactBase(BaseModel):
    nom: str
    email: EmailStr
    telephone: str

    @field_validator("nom")
    @classmethod
    def nom_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("nom ne peut pas être vide")
        return v.strip()

    @field_validator("telephone")
    @classmethod
    def telephone_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("telephone ne peut pas être vide")
        return v.strip()


class ContactCreate(ContactBase):
    pass


class ContactUpdate(BaseModel):
    nom: Optional[str] = None
    email: Optional[EmailStr] = None
    telephone: Optional[str] = None


class Contact(ContactBase):
    id: int

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/health", tags=["health"])
def health_check():
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1")
        return {"status": "healthy", "database": "connected"}
    except Exception as exc:
        logger.error("Health check failed: %s", exc)
        raise HTTPException(status_code=503, detail="Database unavailable")


@app.get("/api/contacts", response_model=list[Contact], tags=["contacts"])
def list_contacts():
    try:
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute("SELECT id, nom, email, telephone FROM contacts ORDER BY id")
                rows = cur.fetchall()
        return [dict(r) for r in rows]
    except Exception as exc:
        logger.error("list_contacts error: %s", exc)
        raise HTTPException(status_code=500, detail="Erreur serveur")


@app.post("/api/contacts", response_model=Contact, status_code=201, tags=["contacts"])
def create_contact(payload: ContactCreate):
    try:
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute(
                    "INSERT INTO contacts (nom, email, telephone) VALUES (%s, %s, %s) RETURNING id, nom, email, telephone",
                    (payload.nom, payload.email, payload.telephone),
                )
                row = cur.fetchone()
            conn.commit()
        return dict(row)
    except psycopg2.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="Un contact avec cet email existe déjà")
    except Exception as exc:
        logger.error("create_contact error: %s", exc)
        raise HTTPException(status_code=500, detail="Erreur serveur")


@app.put("/api/contacts/{contact_id}", response_model=Contact, tags=["contacts"])
def update_contact(contact_id: int, payload: ContactUpdate):
    fields = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not fields:
        raise HTTPException(status_code=400, detail="Aucun champ à mettre à jour")

    set_clause = ", ".join(f"{k} = %s" for k in fields)
    values = list(fields.values()) + [contact_id]

    try:
        with get_conn() as conn:
            with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
                cur.execute(
                    f"UPDATE contacts SET {set_clause} WHERE id = %s RETURNING id, nom, email, telephone",
                    values,
                )
                row = cur.fetchone()
            conn.commit()

        if row is None:
            raise HTTPException(status_code=404, detail="Contact introuvable")
        return dict(row)
    except HTTPException:
        raise
    except psycopg2.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="Un contact avec cet email existe déjà")
    except Exception as exc:
        logger.error("update_contact error: %s", exc)
        raise HTTPException(status_code=500, detail="Erreur serveur")


@app.delete("/api/contacts/{contact_id}", status_code=204, tags=["contacts"])
def delete_contact(contact_id: int):
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM contacts WHERE id = %s RETURNING id", (contact_id,))
                row = cur.fetchone()
            conn.commit()
        if row is None:
            raise HTTPException(status_code=404, detail="Contact introuvable")
    except HTTPException:
        raise
    except Exception as exc:
        logger.error("delete_contact error: %s", exc)
        raise HTTPException(status_code=500, detail="Erreur serveur")
