# Experience Hub Active Pages Extension

Adobe App Builder project for the **Experience Hub (AEM Launchpad)** – **Active Pages** dashboard widget. Shows pages currently being edited in the Universal Editor and who is editing them.

**Extension point:** `aem/launchpad/1`  
**Extension ID:** `agentic-how-to-active-pages`

**Dependencies:** Supabase (presence table), AEM (page metadata via Sling JSON API)

---

## Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Adobe I/O CLI](https://developer.adobe.com/app-builder/docs/guides/getting_started_firefly/#prerequisites): `npm install -g @adobe/aio-cli`
- [Supabase](https://supabase.com/) project for presence tracking
- Access to AEM as a Cloud Service author and Experience Hub

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase

Run the migration scripts against your Supabase project:

- `scripts/supabase-presence-migration.sql` (if not already run by the Presence extension)
- `scripts/supabase-presence-identity-migration.sql`

Presence and Launchpad can share the same Supabase instance and presence table.

### 3. Configure `.env`

Create `.env` with:

```bash
# Adobe I/O Runtime
AIO_runtime_auth=<your-runtime-auth>
AIO_runtime_namespace=<your-namespace>
AIO_runtime_apihost=https://adobeioruntime.net

# Supabase
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_ANON_KEY=<your-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
```

---

## Local development

```bash
aio app run
```

UI runs on `localhost:9080`. For Experience Hub integration, load Experience Hub with `?devMode=true&ext=https://localhost:9080` in the URL to load the extension in dev mode.

---

## Build

```bash
aio app build
```

---

## Deploy

```bash
aio app deploy
```

After deployment, register the extension in AEM Extension Manager for Experience Hub. Add the "Active Pages" widget from the dashboard customization.
