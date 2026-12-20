import express from "express";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";

const app = express();
app.use(express.json());

const PORT = process.env.MCP_PORT || 3001;
const BACKEND_URL = (process.env.BACKEND_API_URL || "http://backend:5000").replace(/\/$/, "");

// Map each Bearer token to a user name and role.
// Example in .env:
// MCP_TOKENS_JSON={"tok_alice_xxx":{"name":"Alice","role":"Student"},"tok_demo_ro":{"name":"DemoViewer","role":"readonly"}}
function loadTokens() {
  try {
    return JSON.parse(process.env.MCP_TOKENS_JSON || "{}");
  } catch {
    console.error("[MCP] Failed to parse MCP_TOKENS_JSON");
    return {};
  }
}

function authenticateRequest(req, res, next) {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.startsWith("Bearer ")) {
    console.log(`[MCP] Auth rejected: missing bearer token (${req.method} ${req.path})`);
    return res.status(401).json({ error: "Missing or invalid Authorization header" });
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const caller = loadTokens()[token];
  if (!caller || !caller.name || !caller.role) {
    console.log(`[MCP] Auth rejected: invalid token (${req.method} ${req.path})`);
    return res.status(401).json({ error: "Invalid token" });
  }

  req.caller = caller; // { name, role }
  next();
}

async function callBackend(path, options = {}) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    throw new Error(`Backend error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}

function createMcpServer(caller) {
  const server = new McpServer({
    name: "cloudlab-reserve-mcp",
    version: "1.0.0",
  });

  // 1) Read tool: search_equipment
  server.tool(
    "search_equipment",
    "Search CloudLab Reserve equipment by optional keyword (name/category/description) or status.",
    {
      query: z.string().max(100).optional().describe("Keyword to match equipment name, category, or description"),
      status: z.enum(["Available", "Under Maintenance"]).optional().describe("Filter by equipment status"),
    },
    async ({ query, status }) => {
      try {
        const items = await callBackend("/api/equipment");
        let filtered = Array.isArray(items) ? items : [];

        if (status) {
          filtered = filtered.filter((e) => e.status === status);
        }
        if (query && query.trim()) {
          const q = query.trim().toLowerCase();
          filtered = filtered.filter(
            (e) =>
              String(e.name || "").toLowerCase().includes(q) ||
              String(e.category || "").toLowerCase().includes(q) ||
              String(e.description || "").toLowerCase().includes(q)
          );
        }

        console.log(`[MCP] tool=search_equipment caller=${caller.name} status=ok count=${filtered.length}`);
        return { content: [{ type: "text", text: JSON.stringify(filtered, null, 2) }] };
      } catch (err) {
        console.log(`[MCP] tool=search_equipment caller=${caller.name} status=error`);
        return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
      }
    }
  );

  // 2) Read tool: list_reservations (strictly scoped to caller.name)
  server.tool(
    "list_reservations",
    "List reservations belonging only to the currently authenticated user.",
    {
      status: z
        .enum(["Pending Approval", "Approved", "Rejected", "Cancelled"])
        .optional()
        .describe("Optional filter by reservation status"),
    },
    async ({ status }) => {
      try {
        const all = await callBackend("/api/reservations");
        let mine = (Array.isArray(all) ? all : []).filter(
          (r) => String(r.requester_name || "").toLowerCase() === caller.name.toLowerCase()
        );

        if (status) {
          mine = mine.filter((r) => r.status === status);
        }

        console.log(`[MCP] tool=list_reservations caller=${caller.name} status=ok count=${mine.length}`);
        return { content: [{ type: "text", text: JSON.stringify(mine, null, 2) }] };
      } catch (err) {
        console.log(`[MCP] tool=list_reservations caller=${caller.name} status=error`);
        return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
      }
    }
  );

  // 3) Create tool: create_reservation
  server.tool(
    "create_reservation",
    "Create a new equipment reservation for the currently authenticated user.",
    {
      equipment_id: z.number().int().positive().describe("Numeric ID of the equipment to reserve"),
      start_time: z.string().min(1).max(40).describe("Start timestamp in ISO 8601 format (e.g. 2026-12-21T10:00:00Z)"),
      end_time: z.string().min(1).max(40).describe("End timestamp in ISO 8601 format (e.g. 2026-12-21T12:00:00Z)"),
    },
    async ({ equipment_id, start_time, end_time }) => {
      if (caller.role === "readonly") {
        console.log(`[MCP] tool=create_reservation caller=${caller.name} status=forbidden`);
        return {
          content: [{ type: "text", text: "Forbidden: read-only token cannot create reservations." }],
          isError: true,
        };
      }

      const start = new Date(start_time);
      const end = new Date(end_time);
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return {
          content: [{ type: "text", text: "Invalid time range: end_time must be a valid ISO timestamp after start_time." }],
          isError: true,
        };
      }

      try {
        const created = await callBackend("/api/reservations", {
          method: "POST",
          headers: { "X-User-Role": caller.role },
          body: JSON.stringify({
            equipment_id,
            requester_name: caller.name,
            requester_role: caller.role,
            start_time: start.toISOString(),
            end_time: end.toISOString(),
          }),
        });

        console.log(`[MCP] tool=create_reservation caller=${caller.name} status=ok reservation_id=${created.id}`);
        return { content: [{ type: "text", text: JSON.stringify(created, null, 2) }] };
      } catch (err) {
        console.log(`[MCP] tool=create_reservation caller=${caller.name} status=error`);
        return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
      }
    }
  );

  // 4) Update tool: cancel_reservation (ownership enforced)
  server.tool(
    "cancel_reservation",
    "Cancel one of the authenticated user's own pending or approved reservations.",
    {
      reservation_id: z.number().int().positive().describe("Numeric ID of the reservation to cancel"),
    },
    async ({ reservation_id }) => {
      if (caller.role === "readonly") {
        console.log(`[MCP] tool=cancel_reservation caller=${caller.name} status=forbidden`);
        return {
          content: [{ type: "text", text: "Forbidden: read-only token cannot cancel reservations." }],
          isError: true,
        };
      }

      try {
        // Ownership check: ensure reservation belongs to this caller
        const all = await callBackend("/api/reservations");
        const target = (Array.isArray(all) ? all : []).find((r) => Number(r.id) === reservation_id);
        if (!target) {
          return { content: [{ type: "text", text: "Reservation not found." }], isError: true };
        }
        if (String(target.requester_name || "").toLowerCase() !== caller.name.toLowerCase()) {
          console.log(`[MCP] tool=cancel_reservation caller=${caller.name} status=forbidden_ownership`);
          return {
            content: [{ type: "text", text: "Forbidden: you can only cancel your own reservations." }],
            isError: true,
          };
        }

        const updated = await callBackend(`/api/reservations/${reservation_id}/cancel`, {
          method: "PATCH",
          headers: { "X-User-Role": caller.role },
          body: JSON.stringify({ requester_name: caller.name }),
        });

        console.log(`[MCP] tool=cancel_reservation caller=${caller.name} status=ok reservation_id=${reservation_id}`);
        return { content: [{ type: "text", text: JSON.stringify(updated, null, 2) }] };
      } catch (err) {
        console.log(`[MCP] tool=cancel_reservation caller=${caller.name} status=error`);
        return { content: [{ type: "text", text: `Error: ${err.message}` }], isError: true };
      }
    }
  );

  return server;
}

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "cloudlab-mcp-server" });
});

const transports = {};

app.post("/mcp", authenticateRequest, async (req, res) => {
  try {
    const sessionId = req.headers["mcp-session-id"];
    let transport;

    if (sessionId && transports[sessionId]) {
      transport = transports[sessionId];
    } else {
      transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (id) => {
          transports[id] = transport;
        },
      });
      transport.onclose = () => {
        if (transport.sessionId) delete transports[transport.sessionId];
      };
      const server = createMcpServer(req.caller);
      await server.connect(transport);
    }

    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("[MCP] Error handling /mcp POST:", err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: "Internal MCP server error" });
    }
  }
});

app.get("/mcp", authenticateRequest, async (req, res) => {
  const sessionId = req.headers["mcp-session-id"];
  if (!sessionId || !transports[sessionId]) {
    return res.status(400).json({ error: "Missing or invalid mcp-session-id" });
  }
  await transports[sessionId].handleRequest(req, res);
});

app.delete("/mcp", authenticateRequest, async (req, res) => {
  const sessionId = req.headers["mcp-session-id"];
  if (!sessionId || !transports[sessionId]) {
    return res.status(400).json({ error: "Missing or invalid mcp-session-id" });
  }
  await transports[sessionId].handleRequest(req, res);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`[MCP] Cloudlab-Reserve MCP Server listening on port ${PORT}`);
});