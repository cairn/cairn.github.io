import { mkdir } from "node:fs/promises";

const CACHE = ".cache/token.json";
type Token = { value: string; expires: number };

/** Stands in for the identity server, which takes a moment to answer. */
async function requestToken(user: string): Promise<Token> {
  await Bun.sleep(20);
  return { value: `token-for-${user}`, expires: Date.now() + 60 * 60 * 1000 };
}

export class Session {
  token: Token | null = null;

  constructor(readonly user: string) {}

  async signIn(): Promise<void> {
    const cache = Bun.file(CACHE);
    if (await cache.exists()) this.token = await cache.json();
    this.refresh();
  }

  async refresh(): Promise<void> {
    this.token = await requestToken(this.user);
    await mkdir(".cache", { recursive: true });
    await Bun.write(CACHE, JSON.stringify(this.token));
  }
}
