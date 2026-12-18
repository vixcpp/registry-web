# Vix.cpp Registry frontend

A TypeScript/Vue frontend for the official Vix.cpp Registry, deployed at https://registry.vixcpp.com. The application reads live data from the Registry API; it contains no mock packages, users or download counts.

## Pages

- Home: package search, popular packages and recent publications.
- Package listing: search, sorting and pagination.
- Package and version details: verified README text, dependencies, installation command, versions and per-day download history.
- Publisher profiles: public information and packages.
- GitHub-only dashboard: publisher creation, member invitations and roles, package list, scoped tokens, active sessions and account settings.
- CLI authorization: review and explicitly approve or deny the exact pending publication.
- Restricted administration: account and publisher suspension, discovery moderation and audit events.
- Documentation: package installation, manifests, publishing, versions, publishers, CI tokens, private Registries and counting semantics.

Package README Markdown is rendered through `marked` and sanitized with DOMPurify. Raw HTML forms, scripts, iframes, objects and embeds are removed. The package page accepts HTTPS README images, subject to the deployed Content Security Policy. Package homepage and repository links are restricted to ordinary HTTP(S) URLs without embedded credentials. The browser never receives GitHub OAuth credentials or signing keys. Sessions are host-only HttpOnly cookies managed by the API; mutations send a CSRF header and the browser's Origin.

## Build

```sh
npm ci
npm test
npm run build
```

The test checks external link safety; the build typechecks with `vue-tsc` and produces static files under `dist/`. The lockfile is refreshed to current compatible Vue, DOMPurify and Vite patch releases. CI runs locked installation, tests and production build. Set `VITE_REGISTRY_API_URL=https://api.registry.vixcpp.com` for a new production deployment. This value is public client configuration, not a secret. The frontend's `vercel.json` includes SPA routing and response headers. The production domain is `registry.vixcpp.com`.

## Search metadata

The build creates route-specific HTML metadata for public documentation and for the packages, versions, and publishers in `seo/catalog-snapshot.json`. It also creates `sitemap.xml`. The build never contacts the Registry API. Refresh the public snapshot with `npm run seo:refresh` after package publication or profile changes, then rebuild and deploy. The refresh checks that it received the complete paginated catalog before replacing the snapshot. Publishers without a listed package cannot be enumerated through the catalog API and are omitted from the sitemap.

Vue Router updates metadata when navigating without a page reload. The Vercel fallback for routes absent from the snapshot is `noindex` until a new snapshot is published; browser-side metadata cannot guarantee social previews or search indexing for those routes. Dashboard and authorization routes have `noindex` HTML and response headers. The canonical origin is always `https://registry.vixcpp.com`, including in previews and local builds.

## Registry documentation

The public `/docs` guide uses `src/docs/pages/*.md` for content and `src/docs/navigation.json` for chapter order, labels, and summaries. Keep `src/seo-pages.json` documentation entries in sync with that navigation; `npm test` checks routes, links, headings, code fence languages, and metadata. Use fenced `terminal` blocks for command transcripts and `cpp`, `toml`, `bash`, `yaml`, or `json` for source. Run `npm run dev` to edit content with Vite hot reload. Build generation writes route-specific HTML for each listed topic, while the Vue documentation page renders the same Markdown locally.

The Registry guide is based on Vix 3.0.2. Verify CLI examples against the installed release and backend permissions before changing them. Do not put live credentials or unpublished package names in examples.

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
