// The settings read from .env.local (see the README). Both are safe to ship in
// the website: the publishable key only does what the database's rules allow.
declare global {
  interface ImportMetaEnv {
    readonly VITE_SUPABASE_URL?: string;
    readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  }
}

export {};
