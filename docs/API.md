# BuildWise HTTP API

Base URL is http://127.0.0.1:8793. [OpenAPI schema](openapi.json) contains the request models. Use application/json for requests with a body. The browser uses same-origin requests and an HTTP-only session cookie.

| Method | Path | Operation |
|---|---|---|
| POST | /api/account/register | Create a local account and sign in |
| POST | /api/account/login | Start an eight-hour session |
| POST | /api/account/logout | Invalidate the current session. Send an empty JSON object |
| GET | /api/account/me | Current username and admin flag |
| GET | /api/dashboard | Own project totals, stage counts and deadlines |
| GET | /api/projects | Own project names, IDs and revisions |
| POST | /api/projects | Create from a complete plan JSON |
| GET | /api/projects/{id} | Read a plan and its calculated summary |
| PUT | /api/projects/{id} | Replace the entire plan with the current revision field included |
| DELETE | /api/projects/{id}?revision=1 | Delete only at the specified revision |
| GET | /api/account/admin/users | Admin only. Account ID, username, role and active flag |
| PATCH | /api/account/admin/users/{id} | Admin only. Set active to true or false for a regular user |
| GET | /api/health | Local service identifier |
| POST | /api/estimate | Stateless calculation with the Plan body |
| POST | /api/analyze | Stateless five-node LangGraph report with the Plan body |

The health, schema, stateless estimate and analysis routes need no login. They do not look up saved records. Project and dashboard requests require a session. X-BuildWise-User is an optional username consistency check used by the UI to detect stale tabs.

## Requests

Register or sign in with username and password. The username starts with a Latin letter, uses letters, digits or underscores and has 3–32 characters. It is stored in lowercase. Passwords must contain 12–128 characters. Six unsuccessful attempts for one name in five minutes trigger a temporary limit.

Export JSON from the budget screen to get a complete Plan. Values use rupees, feet and square feet. Mode is factor or fixed. The optional progress fields can be supplied alongside name, values, mode and expenses.

```json
{
  "done": ["site", "foundation", "structure"],
  "target": "2027-10-15",
  "note": "Request two quotes for windows"
}
```

Each of site, foundation, structure, walls, roof, plumbing, electrical and finishing can be listed once. Target accepts an ISO calendar date or null. Notes have a 300-character limit. GET returns the plan under plan. Add the response revision to the plan before PUT. Keep the revision separate when POSTing a new project. Errors include 401 for a missing or changed session, 403 for role or origin, 404 for unavailable records, 409 for stale or duplicate writes, 415 for content type, 422 for validation and 429 for login throttling.
