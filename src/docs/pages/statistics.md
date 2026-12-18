# Download statistics

The Registry counts a download after an attributed **package-version artifact response completes successfully**. Package and version pages can display totals and recent history when available; publisher profiles display their aggregate. Registry-wide totals are returned by the API, but the current Homepage does not show a statistics strip.

Metadata requests, failed or interrupted transfers, reuse from a local cache and legacy digest-only object routes do not increment the attributed count. A shared content digest is attributed only when requested through a package-version URL. Numbers can change as completed transfers arrive.

A download count is **not** a count of unique developers, installations or active users. Do not infer popularity or security quality from it alone. For response fields, see [HTTP API](/docs/api). For package acquisition and cache reuse, see [dependencies](/docs/dependencies).
