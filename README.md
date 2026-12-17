# Vix Registry frontend

A new TypeScript/Vue frontend for the official Vix Registry. The application reads live data from the Registry API; it contains no mock packages, users or download counts. It is ready for local integration and a Vercel build, but the public service has not been deployed.

## Pages

- Home: live Registry totals, popular packages and recent publications.
- Package listing: search, sorting and pagination.
- Package and version details: verified README text, dependencies, installation command, versions and per-day download history.
- Publisher profiles: public information and packages.
- GitHub-only dashboard: publisher creation, member invitations and roles, package list, scoped tokens, active sessions and account settings.
- CLI authorization: review and explicitly approve or deny the exact pending publication.
- Restricted administration: account and publisher suspension, discovery moderation and audit events.
- Documentation: package installation, manifests, publishing, versions, publishers, CI tokens, private Registries and counting semantics.

Package README Markdown is rendered through `marked` and sanitized with DOMPurify. Raw HTML forms, scripts, iframes, images and embeds are removed. Package homepage and repository links are restricted to ordinary HTTP(S) URLs without embedded credentials. The browser never receives GitHub OAuth credentials or signing keys. Sessions are host-only HttpOnly cookies managed by the API; mutations send a CSRF header and the browser's Origin.

## Build

```sh
npm ci
npm test
npm run build
```

The test checks external link safety; the build typechecks with `vue-tsc` and produces static files under `dist/`. The lockfile is refreshed to current compatible Vue, DOMPurify and Vite patch releases. CI runs locked installation, tests and production build. Set `VITE_REGISTRY_API_URL=https://api.registry.vixcpp.com` in the Vercel production environment. This value is public client configuration, not a secret. The frontend's `vercel.json` includes SPA routing and response headers. Add `registry.vixcpp.com` as a custom domain in Vercel and use the exact DNS record it provides.

## Local HTTPS development

The API requires an HTTPS frontend origin for secure same-site cookies. Run Vite with a locally trusted certificate and a matching isolated Registry configuration:

```sh
VIX_REGISTRY_WEB_CERT=/path/to/localhost.pem \
VIX_REGISTRY_WEB_KEY=/path/to/localhost.key \
VITE_REGISTRY_API_URL=https://localhost:8443 npm run dev
```

Configure the backend with `public-origin = "https://localhost:5173"` and `api-origin = "https://localhost:8443"`. Trust the local certificate in the test browser. The OAuth fixture overrides are permitted only in backend development mode; production requires the real GitHub app and exact public origins.

The same certificate variables also enable HTTPS for `npm run preview`. Build with the intended `VITE_REGISTRY_API_URL` first, then preview the generated bundle on the port configured as the backend's `public-origin`. The Registry integration fixture uses this production bundle so it tests rendered browser behavior without Vite development transforms.

The production content security policy allows the official API origin. Preview deployments with another API origin need a separately reviewed CSP and API origin configuration; production credentials should not be used in previews by default.

The build copies public branding assets from `static/`. The previous site's ignored generated package index remains in the local `public/` directory for workspace preservation, but Vite does not package or serve it.
