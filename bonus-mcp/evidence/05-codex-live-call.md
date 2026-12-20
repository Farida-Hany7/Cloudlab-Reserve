# Codex MCP — Live Test

Date: 20 December 2026.

The Codex CLI displayed the following connection status when executing `/mcp`:

```text
MCP Tools
• cloudlab: connected (4 tools)
```

**Prompt:** Use CloudLab MCP to show my reservations.

Codex returned two upcoming reservations from CloudLab:

| ID | Equipment | Date | Time (Riyadh) | Status |
|---|---|---|---|---|
| #3 | Logic Analyzer | Dec 21, 2026 | 3–4 PM | Pending Approval |
| #4 | FPGA Development Board | Dec 22, 2026 | 3–4 PM | Pending Approval |

Riyadh (UTC+3) time 15:00–16:00 is equivalent to Cairo (UTC+2) time 14:00–15:00. This result confirms that Codex used the same authenticated MCP endpoint as the in-app assistant and Claude.

This file records the actual terminal output supplied by the project user.
