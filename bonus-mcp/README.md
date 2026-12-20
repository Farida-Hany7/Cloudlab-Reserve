# CloudLab Reserve — AI Agent & MCP bonus

This is an isolated bonus deployment of the team's existing CloudLab Reserve booking API and database schema. The original AWS deployment is unchanged. The demo has its own PostgreSQL database, populated by the original API's synthetic seed records. The MCP server calls the existing API on a private loopback address rather than querying PostgreSQL itself. Do not point it at the team's production database. S3 manuals are disabled on this replica because the S3 role belongs to the original AWS deployment; the bonus tools operate on equipment and reservations.

## Architecture

```mermaid
flowchart LR
    A[Browser / CloudLab AI Assistant] -->|HTTPS bearer| R[Render HTTPS reverse proxy]
    C[Claude connector] -->|HTTPS bearer| R
    X[Codex client] -->|HTTPS bearer| R
    R --> G[Node gateway: auth and input checks]
    G --> L[Agent with runtime MCP discovery]
    L -->|tool schemas and results| M[LLM API]
    L -->|MCP tool calls| G
    G -->|loopback application REST API| B[Original CloudLab backend]
    B -->|private DB connection| P[Render PostgreSQL demo database]
```

Render terminates TLS at its public endpoint; the backend process listens on the container's internal port 5000, not its public service port. The gateway only exposes the assistant UI, health, filtered catalog/own bookings and authenticated MCP endpoint.

## Render setup

1. Add the entire `bonus-mcp/` directory to your **own fork** of CloudLab-Reserve, ideally the `Bonus-MCP` branch. Do not merge into the upstream AWS project's main branch until the team approves.
2. Create a **Free PostgreSQL** database in the same region as your service, e.g. Frankfurt. Use a new, isolated database, not the original AWS data. Copy its **Internal Database URL** to your Render Web Service secret named `DATABASE_URL`.
3. Web Service: name `cloudlab-bonus-mcp`, branch `Bonus-MCP`, language Docker, Frankfurt, Free compute, Root Directory blank, Dockerfile Path `./bonus-mcp/Dockerfile`. Build context must be the repository root.
4. Set these Environment Variables in Render (not GitHub). Use the Generate button to create long, distinct tokens:
   * `DATABASE_URL` — internal URL from the Render database.
   * `MCP_TOKEN` — a random secret of 32+ characters; demo student A (can book).
   * `MCP_READ_TOKEN` — a different random secret of 32+ characters; demo student B (read-only).
   * `GROQ_API_KEY` — your own valid Groq API key, do not share it or commit it.
   * `GROQ_MODEL` — `llama-3.3-70b-versatile` (change only to a supported tool-calling model if necessary).
5. Deploy, wait for logs to show the original backend and gateway are listening, then visit the service's assigned HTTPS URL. Health check: `/api/health`. MCP endpoint: `/mcp`. Set health check path to `/api/health` if desired.
6. Open the browser UI and enter your demo access token. Choose a future time and explicitly request a booking. The agent discovers the tool schemas using the MCP SDK, passes them to the model, executes returned tool calls through MCP, and continues up to 8 rounds.

## Tools

| Name | Inputs | Access |
|---|---|---|
| search_equipment | query (string 1–120 chars) | read |
| check_availability | equipment_id (positive integer), start_time/end_time (ISO 8601 with timezone) | read, returns only availability |
| reserve_equipment | equipment_id, start_time, end_time | write; uses authenticated identity, pending approval |
| my_reservations | none | read; only own reservations |

The authenticated caller is never taken from model arguments. Missing/invalid token returns HTTP 401; a read-only token cannot book. Server validates dates and identifiers and reuses the backend's equipment status/conflict checks. Tool traces are returned to the browser and tool name/caller/status logged without secrets. Only synthetic demo data should be used. This is demo token authentication, not a production user-registration system.

## External clients

Use the actual deployed URL, e.g. `https://YOUR-SERVICE.onrender.com/mcp`, never a placeholder in your demo.

Claude: Add a custom connector in Settings > Connectors, specify the HTTPS URL and fixed Authorization header `Bearer YOUR_TOKEN` (use the instructor's guide; if your client does not offer fixed header auth, ask the instructor about an approved alternative). Enable the connector and ask it to search the catalog.

Codex: export the token locally without sharing it. In Windows PowerShell, set the secret in the current process privately:
```powershell
$env:CLOUDLAB_MCP_TOKEN = Read-Host "Enter assigned token" -MaskInput
```
Use the local Codex TOML configuration:
```toml
[mcp_servers.cloudlab_reserve]
url = "https://YOUR-SERVICE.onrender.com/mcp"
bearer_token_env_var = "CLOUDLAB_MCP_TOKEN"
```
Start Codex from that same terminal; run `/mcp` and ask it to search the actual catalog. Do not paste the token into chat or record the token in the video.

## Test / demo evidence

Run `npm ci && npm test` in this directory. The automated test uses a fixture HTTP API, not a real database; it verifies MCP protocol, invalid token rejection, runtime tool discovery, validated requests and caller isolation. For full credit, deploy and repeat an integration test against the actual application database and record the evidence below:
- Agent: "Find the digital oscilloscope, check availability tomorrow 10–11 Cairo time, and reserve it." Show the actual search/check/reserve calls and the pending reservation in My Reservations.
- Claude: search for an equipment item through its connector.
- Codex: show server connected, and call a read tool.
- Invalid token: PowerShell `curl.exe -i -X POST https://YOUR-SERVICE.onrender.com/mcp -H "Content-Type: application/json" -d "{}"` returns 401.
- Optional: use the read-only token to demonstrate a rejected booking.
- Record a short video with tokens hidden and diagrams updated to actual deployed names.
Render Free services sleep after inactivity; wake the service before the demonstration. A working live LLM key and Claude/Codex accounts are prerequisites. A local mocked test does not establish deployment or external client compatibility. No paid resources should be enabled without approval.
