/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_ACCURATE_SECRET_KEY: string
    readonly VITE_ACCURATE_BEARER_TOKEN: string
}

interface ImportMeta {
    readonly env: ImportMetaEnv
}
