-- =============================================================
-- init.sql – Initialisation de la base contacts
-- Exécuté automatiquement par PostgreSQL au premier démarrage
-- =============================================================

-- Extension utile pour les UUIDs (optionnel, non requis ici)
-- CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Table principale ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS contacts (
    id        SERIAL PRIMARY KEY,
    nom       VARCHAR(100) NOT NULL,
    email     VARCHAR(150) NOT NULL UNIQUE,
    telephone VARCHAR(20)  NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index pour la recherche par email
CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_email ON contacts (email);

-- ── Trigger : mise à jour automatique de updated_at ───────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_contacts_updated_at ON contacts;
CREATE TRIGGER trg_contacts_updated_at
    BEFORE UPDATE ON contacts
    FOR EACH ROW
    EXECUTE FUNCTION set_updated_at();

-- ── Données de test ───────────────────────────────────────────
INSERT INTO contacts (nom, email, telephone) VALUES
    ('Alice Martin',    'alice.martin@example.com',    '+33 6 11 22 33 44'),
    ('Bob Dupont',      'bob.dupont@example.com',      '+33 7 55 66 77 88'),
    ('Clara Bernard',  'clara.bernard@example.com',   '+33 6 99 00 11 22'),
    ('David Leroy',    'david.leroy@example.com',     '+33 7 33 44 55 66'),
    ('Emma Petit',     'emma.petit@example.com',      '+33 6 77 88 99 00')
ON CONFLICT (email) DO NOTHING;
