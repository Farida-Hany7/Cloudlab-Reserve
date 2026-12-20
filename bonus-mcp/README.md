# CloudLab Reserve — AI Agent & MCP Integration
**Course:** Cloud Computing (CSE363) — Bonus

## Project overview

We extended CloudLab Reserve with an AI assistant and an MCP server for lab equipment reservations. The assistant discovers available tools from the MCP server at runtime, checks equipment availability, creates reservations and displays the user's bookings.

We deployed the bonus on Railway using Docker, with a separate Neon PostgreSQL database and the original CloudLab backend and database schema. The demonstration uses synthetic lab data and does not modify the team's original AWS deployment. S3 manuals remain part of the original AWS application and are outside this isolated bonus demo.

- Application: https://cloudlab-reserve-production.up.railway.app/
- MCP server: https://cloudlab-reserve-production.up.railway.app/mcp
- Health check: https://cloudlab-reserve-production.up.railway.app/api/health

## Architecture

```mermaid
flowchart LR
    W[Web app] -->|HTTPS 443| R[Railway HTTPS edge]
    C[Claude connector] -->|HTTPS 443| R
    X[Codex client] -->|HTTPS 443| R
    subgraph D[Railway Docker service]
      G[MCP gateway: bearer auth and validation]
      A[AI agent: tool discovery and calls]
      B[CloudLab REST API: internal port 5000]
      G --> A
      A -->|MCP tools/list and tools/call| G
      G -->|Internal REST API| B
    end
    R --> G
    A -->|LLM tool calling| L[Groq GPT-OSS 120B]
    B -->|TLS| P[Neon PostgreSQL]
```

Railway provides the public HTTPS endpoint. The MCP gateway listens on port 10000 inside the service, and the backend API runs on internal port 5000. The MCP tools call the application API rather than querying the database directly. Neon uses an authenticated TLS connection.

## MCP tools

| Tool | Description | Input schema | Access |
|---|---|---|---|
| `search_equipment` | Search equipment by name or category. | `query`: string, 1–120 characters | Read |
| `check_availability` | Check equipment status and reservation conflicts. | `equipment_id`: positive integer; `start_time`, `end_time`: ISO 8601 strings with timezone | Read |
| `reserve_equipment` | Create a pending booking for the authenticated user. | `equipment_id`: positive integer; `start_time`, `end_time`: ISO 8601 strings with timezone | Write |
| `my_reservations` | List the authenticated user's own reservations. | No parameters | Read |

The AI agent uses the MCP SDK to retrieve tool schemas at runtime, passes them to the model, executes the requested calls and returns their results to the model until the task is complete.

## Authentication and validation

- MCP requests require the `Authorization: Bearer <token>` header. Missing or incorrect tokens are rejected with HTTP 401.
- `MCP_TOKEN` maps to a demo student with booking access. `MCP_READ_TOKEN` maps to a different read-only student. The identity is determined on the server.
- Reservation results are scoped to the authenticated user. Availability checks do not expose other users' reservation details.
- The server checks input types, IDs, string length, future dates, valid time intervals and a maximum booking duration of 24 hours. The existing API also checks booking conflicts and equipment status.
- Tool name, caller and result status are logged without exposing secrets. Tool outputs are treated as data, not instructions.
- All credentials are stored in environment variables; example variable names are provided in `.env.example`.

## Setup and deployment

**Requirements:** Git, Docker, Node.js 22/npm for local tests, a PostgreSQL database and a Groq API key.

| Environment variable | Purpose |
|---|---|
| `DATABASE_URL` | Neon PostgreSQL connection string |
| `PGSSLMODE` | `require` |
| `MCP_TOKEN` | Random secret, at least 32 characters |
| `MCP_READ_TOKEN` | Separate random secret for read-only access |
| `GROQ_API_KEY` | Groq API key |
| `GROQ_MODEL` | `openai/gpt-oss-120b` |
| `PORT` | `10000` |
| `RAILWAY_DOCKERFILE_PATH` | `bonus-mcp/Dockerfile` |

Generate different random tokens locally, for example using:
```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Store secrets privately and never commit actual values.

### Local run

Create a private `bonus-mcp/.env` from `.env.example` and fill in the required secrets. Run from the repository root:

```sh
docker build -f bonus-mcp/Dockerfile -t cloudlab-mcp-demo .
docker run --rm --env-file bonus-mcp/.env -p 127.0.0.1:10000:10000 cloudlab-mcp-demo
```

Open http://localhost:10000/.

### Cloud deployment

1. Connect the CloudLab Reserve fork and select the `Bonus-MCP` branch in Railway.
2. Use the repository root as build context and `bonus-mcp/Dockerfile` as Dockerfile path.
3. Create the Neon PostgreSQL database and set the environment variables in Railway.
4. Deploy the service, set the health check to `/api/health`, and generate an HTTPS domain targeting port 10000.
5. Open the application, enter the assigned demo token and use the AI assistant.

## External clients

### Claude

Add a custom connector named **CloudLab**, using the public MCP URL. Choose API key authentication with Authorization: Bearer and enter the assigned token. Enable the connector in a conversation and ask Claude to show reservations.

### Codex

The same endpoint is configured in Codex:

```toml
[mcp_servers.cloudlab]
url = "https://cloudlab-reserve-production.up.railway.app/mcp"
bearer_token_env_var = "CLOUDLAB_MCP_TOKEN"
```

Set the environment variable privately and run `codex mcp list` to verify the configuration. After signing in, `/mcp` showed CloudLab connected with four tools. We asked Codex to show our reservations, and it returned the two pending reservations from the same application database.

## Testing and results

| Test | Result |
|---|---|
| Railway Docker deployment and health check | Passed — Online |
| Authenticated equipment catalog | Passed — 6 items returned |
| Multi-step AI booking | Passed — 4 tool calls and reservation #3 created |
| Claude MCP connector | Passed — retrieved reservation #3 |
| Missing token | Passed — HTTP 401 Unauthorized |
| Read-only access and caller isolation | Implemented and locally fixture-tested; live evidence not included |
| Codex MCP | Passed — connected with 4 tools and retrieved reservations #3 and #4 |

Booking #3 was for the Logic Analyzer, 21 December 2026, 14:00–15:00 Cairo time (12:00–13:00 UTC). Booking #4 was for the FPGA Development Board, 22 December 2026, 14:00–15:00 Cairo time. Both were returned by Codex with status **Pending Approval**. Claude and Codex displayed the equivalent time in Riyadh (15:00–16:00).

### Demo and evidence

- [Demo video (MP4, 1 minute 26 seconds)](evidence/CloudLab_MCP_Demo.mp4) — shows the in-app booking, Claude, HTTP 401 rejection and Codex.

- [Authenticated application and equipment catalog](evidence/01-connected-catalog.webp)
- [Claude using the MCP connector](evidence/02-claude-live-call.webp)
- [Codex MCP configuration](evidence/03-codex-configuration.webp)
- [Codex live MCP connection and reservation results](evidence/05-codex-live-call.md)
- [HTTP 401 authentication test](evidence/06-authentication-test.md)
- [Codex live result screenshot](evidence/07-codex-live-result.png)
- [HTTP 401 screenshot](evidence/08-http-401.png)
- [AI agent tool-call results](evidence/04-agent-tool-trace.md)

The automated MCP fixture tests can be run from `bonus-mcp` using `npm ci` followed by `npm test`. The tests use a fixture backend; the reservation, Claude and Codex results above were obtained from the deployed application.

## Troubleshooting

- HTTP 401: verify the assigned MCP token, not the Groq key.
- LLM HTTP 404: check the configured model; the deployed version uses GPT-OSS 120B.
- Deployment failure: check the selected branch and Dockerfile path.
- Database connection error: verify the connection string and TLS settings.
- The Railway trial has limited usage; verify the service is online before the demonstration.
