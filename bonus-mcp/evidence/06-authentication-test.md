# MCP Authentication — Live HTTP Test

A request was sent to the deployed MCP endpoint without an Authorization header.

```powershell
curl.exe -i -X POST "https://cloudlab-reserve-production.up.railway.app/mcp" -H "Content-Type: application/json" -d "{}"
```

Observed response (relevant lines):

```http
HTTP/1.1 401 Unauthorized
Cache-Control: no-store
Content-Type: application/json; charset=utf-8
www-authenticate: Bearer

{"error":"Authentication required"}
```

Result: **PASS**. The public endpoint rejects unauthenticated requests. The response above is transcribed from the actual PowerShell test on 20 December 2026.
