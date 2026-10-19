# Architecture rules
- Use a static manifest for home-screen installation without offline app-shell caching; this avoids stale deployments in previews and installed apps.
- Keep the legacy `/sw.js` replacement worker for a cleanup release, without client registration; returning installations need the same deployed path to remove old app-owned caches while preserving messaging caches.