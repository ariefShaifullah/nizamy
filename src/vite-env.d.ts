/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Never add API keys with a VITE_ prefix; client env values are public.
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
