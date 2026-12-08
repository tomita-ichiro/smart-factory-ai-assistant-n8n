-- PostgreSQL + pgvector Schema for Smart Factory AI Assistant (n8n)
-- Requires the pgvector extension installed on your PostgreSQL server.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS employees (
  employee_id   VARCHAR(20)  PRIMARY KEY,
  employee_name VARCHAR(120) NOT NULL,
  department    VARCHAR(80)  NOT NULL,
  position      VARCHAR(80)  NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS production_records (
  record_id           VARCHAR(30) PRIMARY KEY,
  production_date     DATE        NOT NULL,
  shift               VARCHAR(30) NOT NULL,
  machine_name        VARCHAR(80) NOT NULL,
  product_name        VARCHAR(120) NOT NULL,
  production_quantity INTEGER     NOT NULL CHECK (production_quantity >= 0),
  defect_quantity     INTEGER     NOT NULL CHECK (defect_quantity >= 0)
);

CREATE TABLE IF NOT EXISTS chat_interactions (
  id                 BIGSERIAL   PRIMARY KEY,
  telegram_chat_id   VARCHAR(80) NOT NULL,
  username           VARCHAR(120) NOT NULL,
  user_question      TEXT        NOT NULL,
  assistant_response TEXT        NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Used by n8n PGVector Store node (tableName: "sop_documents", 1536-dim embeddings)
CREATE TABLE IF NOT EXISTS sop_documents (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  text      TEXT,
  metadata  JSONB,
  embedding VECTOR(1536)
);

-- Recommended defense-in-depth: create a dedicated read-only PostgreSQL role
-- for the AI Agent's "Query Factory Database" tool so write statements are blocked at the DB layer.
-- CREATE ROLE factory_agent_ro LOGIN PASSWORD 'CHANGE_ME_STRONG_PASSWORD';
-- GRANT SELECT ON employees, production_records TO factory_agent_ro;
