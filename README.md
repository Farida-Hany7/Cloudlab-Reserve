# CloudLab Reserve
Smart Campus Lab & Equipment Booking System - CSE363 Cloud Computing, Alamein International University.

## Overview
Web-based system to discover lab equipment, request bookings, approve/reject them,
and securely retrieve manuals via short-lived S3 presigned URLs.

- **Workflow A (Discover & Request):** Student searches equipment, picks a slot, submits a request (Pending Approval).
- **Workflow B (Review & Retrieve):** Lab Engineer approves/rejects; student views status and gets a presigned link to the manual.
- **Bonus Extension (AI Agent & MCP Server):** Adds a remote HTTPS Model Context Protocol (MCP) server and a loop-based AI Lab Assistant supporting runtime tool discovery, multi-step tool calling, Bearer token authentication, and per-user data scoping.

## Architecture
Single EC2 instance (t3.micro) in a custom VPC (10.0.0.0/16) running Docker Compose (App + DB + MCP Server + Caddy reverse proxy containers),
a separate 20 GB gp3 EBS volume for DB data, a private S3 bucket (Block Public Access + Versioning) for manuals,
and LabInstanceProfile (LabRole) for IAM access without hard-coded credentials.

Caddy terminates HTTPS on port `443`, proxying `/mcp*` to the internal `mcp-server:3001` container and all other traffic to the `frontend:80` container.

```mermaid
flowchart TB
    subgraph External["External Users & Clients"]
        Browser["User Browser"]
        Claude["Claude (Custom Connector)"]
        Codex["Codex CLI"]
    end

    subgraph AWS["AWS Cloud (Custom VPC 10.0.0.0/16)"]
        subgraph EC2["EC2 Instance (t3.micro) - Docker Compose"]
            Caddy["Caddy Reverse Proxy\nPorts 80 / 443 (HTTPS)"]

            subgraph DockerNet["Internal Docker Network (cloudlab-net)"]
                FE["frontend (Nginx + React)\nPort 80"]
                BE["backend (Node.js/Express)\nPort 5000 + AI Agent"]
                MCP["mcp-server\nPort 3001 (/mcp)"]
                DB[("db (PostgreSQL 16)\nPort 5432")]
            end
        end

        EBS[("EBS Volume\n20 GB gp3")]
        S3[("Private S3 Bucket\nManuals")]
        IAM["IAM LabInstanceProfile\n(LabRole)"]
    end

    Gemini["Gemini API\n(Tool-Calling Loop)"]

    Browser -->|"HTTPS :443"| Caddy
    Claude -->|"HTTPS :443 /mcp\nBearer Token"| Caddy
    Codex -->|"HTTPS :443 /mcp\nBearer Token"| Caddy

    Caddy -->|"/"| FE
    Caddy -->|"/mcp*"| MCP
    FE -->|"/api/*"| BE
    BE -->|"MCP Client\n(Internal)"| MCP
    BE -->|"Tool Calling"| Gemini
    MCP -->|"REST API"| BE
    BE --> DB
    DB --- EBS
    BE -->|"Presigned URLs"| S3
    EC2 -.-> IAM
```

## Team
| Name | ID | Role |
|---|---|---|
| Abdelrahman Ahmed Sayed | 23101871 | Architect & Backend Lead |
| Abdullrahman Alkady | 23101418 | Compute & Networking |
| Ekram Wael | 23101865 | Identity & Storage |
| Hessein Ahmed Nassar | 22100597 | Docker & Deployment |
| Sara Saeed Yousuf Saleh | 22100159 | Automation & FinOps |
| Farida Hany Mohamed | 22100342 | QA Testing & Documentation |

## Repository Structure
- `app/backend` - Node.js/Express API (includes `routes/agent.js` for the AI Agent loop)
- `app/frontend` - React (Vite) app served by Nginx (includes `src/pages/AgentPage.jsx`)
- `app/mcp-server` - Remote MCP Server exposing lab equipment and reservation tools
- `Caddyfile` - Reverse proxy configuration with automatic HTTPS (port 443)
- `docker-compose.yml` - Full stack (`db`, `backend`, `mcp-server`, `frontend`, `caddy`)
- `.env.example` - Environment variable template (secrets are kept in `.env` and excluded from Git)
- `infra/` - VPC, EC2, Security Group documentation
- `scripts/` - AWS CLI commands and reusable automation script
- `tests/` - test plan (T0-T8) and API smoke test
- `docs/` - architecture, evidence, report templates

## Bonus: MCP Server & AI Agent

### Exposed MCP Tools
- `search_equipment` — Search available lab equipment by keyword and status
- `list_reservations` — List reservations scoped to the authenticated user's token
- `create_reservation` — Book an equipment item for a given date/time slot
- `cancel_reservation` — Cancel an existing reservation belonging to the authenticated user

### Security & Scoping
- **Bearer Token Authentication:** Every request to `/mcp` requires `Authorization: Bearer <token>`. Missing or invalid tokens return `401 Unauthorized`.
- **Per-User Data Scoping:** Tokens are mapped to user identities and roles via `MCP_TOKENS_JSON`. Users can only view and manage their own reservations.
- **Role Restrictions:** Read-only tokens cannot execute write operations.
- **Secrets Management:** `GEMINI_API_KEY`, `MCP_AGENT_TOKEN`, and `MCP_TOKENS_JSON` are stored exclusively in `.env` (git-ignored).
- **Network Isolation:** Only ports `80` and `443` (Caddy) are exposed publicly on EC2; `5432`, `5000`, and `3001` remain internal to the Docker network.

## Quick Start

### Production (EC2 with HTTPS)
1. Point your domain/subdomain to the EC2 public IP.
2. Replace `your-domain.example` in `Caddyfile` with your real domain.
3. Copy `.env.example` to `.env` and fill in your real `GEMINI_API_KEY`, `MCP_AGENT_TOKEN`, and `MCP_TOKENS_JSON` (make sure `MCP_AGENT_TOKEN` matches a token in `MCP_TOKENS_JSON`).
4. Ensure Security Group inbound rules allow ports `80` and `443` only (keep `5432`, `5000`, and `3001` closed).
5. Run:
   ```bash
   docker compose up -d --build
   ```

### Local Development
1. Copy `.env.example` to `.env` and fill in your values.
2. Create a local-only `docker-compose.override.yml`:
   ```yaml
   services:
     db:
       volumes:
         - pgdata:/var/lib/postgresql/data
     mcp-server:
       ports:
         - "3001:3001"
     frontend:
       ports:
         - "8080:80"
   volumes:
     pgdata:
   ```
3. Run:
   ```bash
   docker compose up -d --build db backend mcp-server frontend
   ```
4. Open `http://localhost:8080` and select the **AI Assistant** tab.

## Connecting External MCP Clients

### Claude (Custom Connector)
- Server URL: `https://your-domain.example/mcp`
- Header: `Authorization: Bearer <your-token>`

### Codex
Set your token as an environment variable and configure `~/.codex/config.toml`:
```toml
[mcp_servers.cloudlab]
url = "[https://your-domain.example/mcp](https://your-domain.example/mcp)"
bearer_token_env_var = "CLOUDLAB_MCP_TOKEN"
```
Then run `/mcp` inside Codex to verify tool discovery.

## Testing

### Core Tests
See `tests/TEST_PLAN.md` (T1-T8) and `docs/evidence/`.

### MCP Auth Test (Must Return 401)
Verify unauthorized requests are rejected:
```bash
curl -i -X POST [https://your-domain.example/mcp](https://your-domain.example/mcp) -H "Content-Type: application/json" -d "{}"
```
Local equivalent:
