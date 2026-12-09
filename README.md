# Smart Factory AI Assistant (n8n + PostgreSQL/PGVector + Telegram + Google Docs)

![Smart Factory AI Assistant architecture preview](docs/preview.png)

An end-to-end **n8n AI workflow automation** system built for a smart manufacturing scenario (**ABC Manufacturing Sdn. Bhd.**) during hands-on **Generative AI & Automation** training at the **Selangor Human Resource Development Centre (SHRDC)**.

It combines structured SQL analytics, PDF SOP Retrieval-Augmented Generation (RAG) with `pgvector`, multi-channel conversational AI (n8n Chat + Telegram), interaction audit logging, and automated executive report generation to Google Docs.

> **Sanitized template repository:** All personal n8n credential IDs, instance metadata, Google Drive folder IDs, and training-provider assessment documents have been removed. A synthetic `samples/sample-production-data.csv` and PostgreSQL schema are provided so you can test the workflow in your own n8n instance.

## Architecture Overview

```mermaid
flowchart LR
  subgraph P1["1. Production CSV Pipeline"]
    F1["Form Trigger (CSV)"] --> E1["Extract CSV Rows"]
    E1 --> PG1["PostgreSQL Upsert (production_records)"]
    PG1 --> SUM["Summarize Production & Defects"]
  end

  subgraph P2["2. SOP RAG Ingestion"]
    F2["Form Trigger (SOP PDFs)"] --> LOADER["PDF Loader + Recursive Text Splitter"]
    LOADER --> EMB1["OpenAI Embeddings (1536d)"]
    EMB1 --> VEC1["PGVector Insert (sop_documents)"]
  end

  subgraph P3["3. Multi-Channel AI Assistant"]
    TG["Telegram Trigger"] --> NORM["Normalize Chat Input"]
    CHAT["n8n Chat Trigger"] --> NORM
    NORM --> AGENT["AI Agent + Window Memory (8 turns)"]
    AGENT <--> SQLT["PostgreSQL Read-Only Tool"]
    AGENT <--> RAGT["PGVector SOP Search Tool (topK=6)"]
    AGENT --> LOG["Log Q&A (chat_interactions)"]
    LOG --> ROUTE{"Channel?"}
    ROUTE -- Telegram --> TGOUT["Send HTML-Escaped Telegram Reply"]
    ROUTE -- n8n Chat --> CHATOUT["Return Chat Reply"]
  end

  subgraph P4["4. Executive Report Automation"]
    MAN["Manual Trigger"] --> Q1["Production Summary + Machine Breakdown + Chat Logs"]
    Q1 --> LLM["LLM Chain (Plain-Text Executive Report)"]
    LLM --> GDOC["Save as Google Doc (Google Drive)"]
  end
```

## Four Integrated Pipelines

1. **Production CSV Ingestion & Aggregation**
   - Accepts `.csv` uploads via an n8n Form Trigger, parses rows with BOM/header handling, upserts records into PostgreSQL using parameterized `$1..$7` queries (`ON CONFLICT (record_id) DO UPDATE`), and summarizes total production and defect quantities.
2. **SOP PDF RAG Ingestion (`pgvector`)**
   - Accepts company SOP PDFs via Form Trigger, splits pages with `RecursiveCharacterTextSplitter` (`chunkOverlap: 200`), embeds chunks at `1536` dimensions, and indexes them into PostgreSQL (`sop_documents`).
3. **Multi-Channel Smart Factory AI Agent (Telegram + n8n Chat)**
   - Normalizes Telegram messages and n8n Chat inputs into a shared schema (`source`, `chatId`, `username`, `userQuestion`).
   - Uses a grounded system prompt with two tools:
     - **Query Factory Database (`postgresTool`):** Read-only `SELECT` queries against `employees` and `production_records`, with guidance to check `DISTINCT machine_name` when no exact match exists.
     - **Search Company SOPs (`vectorStorePGVector`):** Semantic lookup (`topK: 6`) over indexed maintenance, workplace safety, and emergency SOPs.
   - Persists every question/answer pair to `chat_interactions` and routes responses back to Telegram (HTML-escaped and truncated to Telegram's 4,000-character limit) or n8n Chat.
4. **Automated Management Reporting (Google Docs)**
   - Aggregates overall production performance, per-machine defect rates (`SUM(defect_quantity) / SUM(production_quantity)`), and the latest 30 employee chatbot interactions, generates a structured plain-text executive summary, and exports it directly to Google Drive as a Google Doc.

## Repository Structure

```text
.
├── .github/workflows/ci.yml                # Validates workflow JSON graph & sanitization rules
├── database/
│   └── schema.sql                          # PostgreSQL + pgvector table definitions & read-only role template
├── samples/
│   └── sample-production-data.csv          # Fictional 6-row CSV matching the production schema
├── scripts/
│   └── verify.mjs                          # Verifies node graph connections & zero leaked IDs/secrets
├── workflows/
│   └── smart-factory-ai-assistant.json     # Sanitized, importable n8n workflow (34 nodes)
└── LICENSE
```

## Setup Guide (Self-Hosted or Cloud n8n)

### 1. Prepare PostgreSQL with `pgvector`

Run `database/schema.sql` against your PostgreSQL database:

```powershell
psql -U postgres -d factory_assistant -f database/schema.sql
```

*(Security best practice: bind the AI Agent's **Query Factory Database** tool to a dedicated read-only PostgreSQL role such as `factory_agent_ro` so write/DDL queries are blocked at the database layer, not only by prompt instructions.)*

### 2. Import the Workflow into n8n

1. In n8n, open **Workflows → Import from File** and select `workflows/smart-factory-ai-assistant.json`.
2. Create and attach the following **native n8n credentials** in the n8n UI (never paste keys into node text fields):
   - **Postgres** (`postgres`) — used by CSV ingestion, chat logging, reporting, and PGVector nodes *(use a read-only Postgres credential for **Query Factory Database**)*.
   - **OpenAI** (`openAiApi`) — used by the chat models and `1536`-dim embeddings nodes *(select any OpenAI-compatible chat model supported by your account)*.
   - **Telegram API** (`telegramApi`) — used by **Telegram Message Trigger** and **Send Telegram Reply**.
   - **Google Drive OAuth2 API** (`googleDriveOAuth2Api`) — used by **Save Report as Google Doc** *(also replace `REPLACE_WITH_GOOGLE_DRIVE_FOLDER_ID` with your destination folder ID)*.
3. Test the CSV form with `samples/sample-production-data.csv`, upload your own PDF SOPs to the SOP form, then activate the workflow.

### 3. Run Verification Locally

```powershell
node scripts/verify.mjs
```

## Security Notes & Limitations

- **Training lab project:** Built and tested during SHRDC Generative AI practical training; no live hosted demo is provided because the workflow requires private database, LLM, Telegram, and Google Drive credentials.
- **Database-layer enforcement:** Prompt instructions tell the agent to run read-only `SELECT` queries only, but any real deployment **must** enforce read-only privileges on the PostgreSQL role used by `Query Factory Database`.
- **No proprietary course documents included:** Assessment PDFs, sample employee rosters, and original generated reports were intentionally excluded.

## License

MIT License — Copyright (c) 2026 Ichiro Tomita. See [LICENSE](LICENSE).
