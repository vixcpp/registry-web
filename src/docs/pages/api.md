# Registry HTTP API

The website uses the C++ Registry backend through its existing API client. For normal acquisition and publication, prefer the supported Vix CLI. These endpoints describe current user-facing behavior, not a separately versioned third-party SDK guarantee. The public API origin is `https://api.registry.vixcpp.com`.

## Public catalog

| Method and path | Purpose | Authentication |
| --- | --- | --- |
| `GET /api/v1/catalog` | Paginated package summaries. Query: `q`, `publisher`, `sort` (`popular`, `recent`, `updated`; omit for name order) and `page`. | None |
| `GET /api/v1/catalog/{publisher}/{package}` | Package identity, version list, declared metadata, dependencies and download history. | None |
| `GET /api/v1/catalog/{publisher}/{package}/versions/{version}` | One version's catalog details. | None |
| `GET /api/v1/catalog/publishers/{name}` | Public publisher profile. | None |
| `GET /api/v1/stats` | Registry totals. | None |
| `GET /api/v1/catalog/{publisher}/{package}/versions/{version}/download` | Attributed package artifact response. | None; use the CLI for verified acquisition. |

For example, `GET /api/v1/catalog?q=hello&page=1` returns `packages`, `total`, `page` and `page_size`. Entries include `publisher`, `name`, `identity`, `latest_version`, optional description and download counts. A package detail response includes `versions`; a version can include `state`, publication time, dependencies, README, license and source URLs. Fields may be null when the publisher did not supply them. An invalid query returns `400`; an unknown package or version returns `404`. A revoked artifact returns `410`. Catalog responses are for display; the CLI authenticates metadata and content independently.

## Browser account and publisher operations

| Method and path | Purpose | Requirements |
| --- | --- | --- |
| `GET /api/v1/me`, `GET /api/v1/sessions` | Current identity and active sessions. | Authenticated browser session. |
| `POST /api/v1/logout`, `DELETE /api/v1/sessions/{id}` | End a session. | Session plus CSRF token. |
| `GET /api/v1/publishers`, `GET /api/v1/publishers/{name}/members` | Memberships and publisher management data. | Session and appropriate membership. |
| `POST /api/v1/publishers`, `PUT /api/v1/publishers/{name}` | Create a publisher or edit its profile. | Session, CSRF and required permission. |
| `POST /api/v1/publishers/{name}/invitations`, `GET /api/v1/invitations`, `POST /api/v1/invitations/{id}/accept` | Invite or accept membership. | Session; mutations require CSRF. |
| `PUT` or `DELETE /api/v1/publishers/{name}/members/{id}` | Change role or remove a member. | Session, CSRF and permission. |
| `GET /api/v1/tokens`, `POST /api/v1/tokens`, `DELETE /api/v1/tokens/{id}` | List, create or revoke publication tokens. | Session; mutations require CSRF. |
| `GET /api/v1/authorizations/{code}`, `POST /api/v1/authorizations/{code}/approve` or `/deny` | Review and decide a CLI publication request. | Session, publisher role; mutations require CSRF. |
| `PUT /api/v1/packages/{publisher}/{package}/versions/{version}/lifecycle` | Authorized version lifecycle change. | Session, CSRF and required role. |

The GitHub login starts at `/auth/github/start` and returns through the backend callback. Session cookies are HttpOnly; the browser sends a CSRF header for mutations. Do not place credentials or authorization codes in examples or logs. Common responses include `401 authentication_required`, `403 publisher_permission_denied` or `csrf_rejected`, `404 not_found`, `409` for conflicts, `410` for expired authorization or revoked artifacts, `422` for invalid input, and `429` for rate limiting. Check the specific error body before acting. Internal administration, signing and storage endpoints are outside this user API reference.
