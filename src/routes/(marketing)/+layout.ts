// Marketing pages are server-rendered so crawlers and LLM agents see real
// copy in the HTML (the app itself stays client-rendered: root +layout.ts has
// ssr = false).
export const ssr = true;
export const prerender = true;
