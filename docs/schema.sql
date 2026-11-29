-- GreenTrade / BambooCarbon — Core Database Schema
-- Day-one tables: users, land_plots, credits
-- Run this against your Postgres instance (local, Neon, or Supabase)

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- USERS — farmers, buyers/companies, admins/verifiers
-- ============================================================
CREATE TYPE user_role AS ENUM ('farmer', 'buyer', 'admin');

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name            VARCHAR(150) NOT NULL,
    email           VARCHAR(150) UNIQUE NOT NULL,
    password_hash   TEXT NOT NULL,
    role            user_role NOT NULL,
    phone           VARCHAR(20),               -- useful for farmers, esp. with voice/chatbot flow
    cnic            VARCHAR(15) UNIQUE,        -- set via profile completion at land-registration time, NOT at signup
    organization    VARCHAR(150),               -- for buyers/companies
    receiving_account VARCHAR(30),              -- bank account number for farmer payouts
    bank_name       VARCHAR(100),              -- bank name (e.g. HBL, UBL, MCB)
    branch_code     VARCHAR(20),               -- bank branch code
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- LAND RECORDS (dummy dataset, simulating a government registry)
-- Supervisor-provided / seeded reference data — NOT user-editable
-- ============================================================
CREATE TABLE land_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    record_ref       VARCHAR(50) UNIQUE NOT NULL,   -- e.g. 'LR-2024-00123'
    owner_name_on_file VARCHAR(150) NOT NULL,
    owner_cnic_on_file VARCHAR(15) NOT NULL,        -- format 'XXXXX-XXXXXXX-X', the real ownership check
    registered_area_acres NUMERIC(10,2) NOT NULL,
    boundary_geojson  JSONB NOT NULL,               -- official boundary polygon (dummy data)
    region           VARCHAR(100),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- LAND PLOTS — farmer's submitted registration, references a land_record
-- ============================================================
CREATE TYPE verification_status AS ENUM (
    'pending',            -- just submitted, awaiting pre-checks
    'flagged',             -- automated pre-checks raised concerns, awaiting admin review
    'verified',            -- admin approved
    'rejected'             -- admin rejected
);

CREATE TABLE land_plots (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    land_record_id       UUID REFERENCES land_records(id),   -- link to dummy govt record
    claimed_cnic          VARCHAR(15) NOT NULL,                -- entered at registration time, checked against land_records.owner_cnic_on_file
    cnic_match             BOOLEAN,                             -- computed on submit: does claimed_cnic match the record on file?
    claimed_boundary_geojson JSONB NOT NULL,                  -- farmer-submitted GPS boundary
    claimed_area_acres   NUMERIC(10,2) NOT NULL,
    calculated_area_acres NUMERIC(10,2),                      -- computed via shoelace/geodesic calc
    bamboo_species       VARCHAR(100) NOT NULL,
    density_per_acre     INTEGER,
    age_years            NUMERIC(4,1),
    document_url         TEXT,                                -- uploaded ownership doc
    ndvi_value           NUMERIC(4,3),                         -- latest NDVI reading (0.000 - 1.000)
    ndvi_baseline        NUMERIC(4,3),                         -- NDVI at time of verification (for later drift checks)
    confidence_score     INTEGER,                              -- 0-100, computed from area/NDVI/doc/duplicate checks
    flag_reasons         JSONB DEFAULT '[]',                   -- serious issues requiring admin review (e.g. CNIC mismatch, polygon outside boundary, low NDVI)
    warning_reasons      JSONB DEFAULT '[]',                   -- non-blocking notes for admin (e.g. farmer planted bamboo on only part of their land)
    status                verification_status NOT NULL DEFAULT 'pending',
    verified_by          UUID REFERENCES users(id),            -- admin who made the final call
    verified_at          TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- CREDITS — issued once a plot is verified; ledger with status history
-- ============================================================
CREATE TYPE credit_status AS ENUM (
    'issued',       -- verified, not yet listed
    'listed',       -- on the marketplace
    'sold',         -- purchased by a buyer
    'under_review', -- post-sale NDVI drop detected, flagged for re-check
    'disputed',     -- confirmed issue after re-check (e.g. harvested after sale)
    'revoked'       -- credit invalidated
);

CREATE TABLE credits (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plot_id             UUID NOT NULL REFERENCES land_plots(id) ON DELETE CASCADE,
    sequestration_estimate_tons NUMERIC(10,2) NOT NULL,   -- current-year estimate from ML model
    projection_json      JSONB,                            -- 5-10 year growth projection curve
    suggested_price      NUMERIC(10,2),                     -- from price suggestion engine
    listed_price         NUMERIC(10,2),                     -- farmer's actual listed price
    buyer_id             UUID REFERENCES users(id),
    status               credit_status NOT NULL DEFAULT 'issued',
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    listed_at             TIMESTAMPTZ,
    sold_at               TIMESTAMPTZ,
    last_recheck_at        TIMESTAMPTZ,                      -- last scheduled NDVI re-verification
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================
-- CREDIT STATUS HISTORY — audit trail (ledger requirement)
-- ============================================================
CREATE TABLE credit_status_history (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    credit_id     UUID NOT NULL REFERENCES credits(id) ON DELETE CASCADE,
    old_status    credit_status,
    new_status    credit_status NOT NULL,
    reason        TEXT,
    changed_by    UUID REFERENCES users(id),   -- null if system-triggered (e.g. scheduled NDVI job)
    changed_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Helpful indexes
CREATE INDEX idx_land_plots_farmer ON land_plots(farmer_id);
CREATE INDEX idx_land_plots_status ON land_plots(status);
CREATE INDEX idx_credits_plot ON credits(plot_id);
CREATE INDEX idx_credits_status ON credits(status);
CREATE INDEX idx_credits_buyer ON credits(buyer_id);

-- ============================================================
-- MIGRATION: add warning_reasons column to land_plots
-- Run this if your land_plots table was created before this update:
-- ============================================================
-- ALTER TABLE land_plots ADD COLUMN IF NOT EXISTS warning_reasons JSONB DEFAULT '[]';

-- ============================================================
-- MIGRATION: add bank_name, branch_code, receiving_account columns
-- Run this if your users table was created before this update:
-- ============================================================
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS receiving_account VARCHAR(30);
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100);
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS branch_code VARCHAR(20);
