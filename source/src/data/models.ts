/* Sources of models built into Cairn (see version.ts). The colours of the flames are ours and mean nothing but "this one is chosen". */
export type Source = { name: string; flame: string; /** runs on the visitor's own machine */ local?: boolean; /** you may enter a key for it */ key?: boolean; goes: string; how: string };

const HERE = "The model runs on this machine, and what it reads stays here, unless you point Cairn at another host.", to = (who: string) => `What the model reads goes to ${who}.`;
export const SOURCES: Source[] = [
  { name: "Anthropic", flame: "#ffb547", key: true, goes: to("Anthropic"), how: "Connect with an API key." },
  { name: "ChatGPT", flame: "#63e6b4", goes: to("OpenAI"), how: "Sign in with your subscription." },
  { name: "SpaceXSI", flame: "#dbe4ff", key: true, goes: to("SpaceXSI"), how: "Grok models. Sign in or use a key." },
  { name: "OpenRouter", flame: "#9a8cff", key: true, goes: to("OpenRouter and on to the model you pick"), how: "Sign in or use a key." },
  { name: "OpenCode Go", flame: "#ffe066", goes: to("OpenCode Go and on to the model you pick"), how: "Connect it with /provider." },
  { name: "Meta", flame: "#58a6ff", goes: to("Meta"), how: "Connect it with /provider." },
  { name: "Wafer", flame: "#ff7fb0", goes: to("Wafer"), how: "New in 0.5.0." },
  { name: "CLIProxyAPI", flame: "#d48cff", goes: "What the model reads goes through your proxy to the account behind it.", how: "You run the proxy yourself." },
  { name: "Your own endpoint", flame: "#7fe8ff", goes: to("the address you enter"), how: "Any server that speaks the OpenAI or Anthropic format." },
  { name: "Ollama or llama.cpp", flame: "#ff8a3c", local: true, goes: HERE, how: "No key, no account." },
];
/** the two groups of the page, and the three the light stops at by itself: one with a key, one with a sign-in, one on your own machine */
export const GROUPS = [{ head: "Goes to the provider", of: SOURCES.flatMap((s, i) => (s.local ? [] : [i])) }, { head: "Stays on your machine", of: SOURCES.flatMap((s, i) => (s.local ? [i] : [])) }] as const;
export const SHOWN = [0, 1, SOURCES.findIndex((s) => s.local)] as const;
export const KEYS = "Keys you enter in Cairn are saved in your system keychain, not in a plain text file.";
