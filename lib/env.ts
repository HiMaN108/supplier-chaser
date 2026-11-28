import "server-only";

// Reads a secret from the environment, treating the placeholder values from
// .env.example ("xxxxxxxx", "your-app.example.com", "<...>") as not set.
// Judges may copy .env.example to .env as-is; the app must still start in
// demo mode instead of calling providers with fake keys.

const PLACEHOLDER = /x{4,}|example\.com|^<.*>$|^your[-_]|changeme/i;

export function secret(name: string): string | undefined {
  const v = process.env[name]?.trim();
  if (!v || PLACEHOLDER.test(v)) return undefined;
  return v;
}

export function hasSecrets(...names: string[]): boolean {
  return names.every((n) => secret(n) !== undefined);
}
