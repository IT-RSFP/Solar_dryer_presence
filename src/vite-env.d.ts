/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
  /**
   * Apps Script web app that serves the impact snapshot as JSON.
   * Must include `?format=json` — the bare /exec URL returns the HTML report.
   * Public by design (the endpoint is deployed "Anyone"), like the Supabase keys.
   */
  readonly VITE_IMPACT_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
