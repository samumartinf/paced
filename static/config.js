// Runtime configuration for self-hosted web builds.
// A Docker entrypoint or reverse proxy can overwrite this file to point the
// app at a different PocketBase server without rebuilding:
//   window.__PACED_CONFIG__ = { pocketbaseUrl: "https://paced.example.com" };
window.__PACED_CONFIG__ = window.__PACED_CONFIG__ || {};
