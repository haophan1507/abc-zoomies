// The YouTube channel this machine is connected to: the Google key file the project owner chose, and the sign-in of the
// channel's owner (someone invited to a channel in YouTube Studio cannot use the API, so the owner signs in once on each
// machine). Both stay in app/data/ (google-client.json, youtube-token.json), never in git, and no answer, log or error of
// this server holds them. A sign-in is kept only after the person at this page said it is the right channel: the wrong
// Google account would otherwise send videos to somebody's own channel.
import fs from "node:fs";
import path from "node:path";
import open from "open";
import { retryHeld, writeAtomic } from "../../scripts/lib/files.mjs";
import { dataDir } from "../../scripts/lib/machine.mjs";
import { connect, readClient, revoke, startLogin, YoutubeError, type Api, type Channel, type Client, type Login } from "../../scripts/lib/youtube.mjs";
import { publish } from "./bus.ts";
import { route, UserError } from "./http.ts";
import { readJson } from "./store.ts";

type Token = { refreshToken: string; channel: Channel; expired?: true };
type Shown = { what: string; next: string; detail?: string };
type ShownChannel = { id: string; title: string; thumb?: string };
export type Connection = {
  // none = no key file yet, client = nobody signed in, expired = the sign-in is no longer good
  state: "none" | "client" | "connected" | "expired";
  channel?: ShownChannel;
  // a sign-in going on: the page at Google to open
  login?: { url: string };
  // signed in, waiting for a yes: the channel; replaces = the name of another channel connected now
  confirm?: { channel: ShownChannel; replaces?: string };
  // why the last sign-in came to nothing
  problem?: Shown;
};

const CLIENT = "google-client.json";
const TOKEN = "youtube-token.json";
const THIS_USER = 0o600;

// What YouTube refused, as the page shows it.
export function told(err: unknown): UserError {
  if (err instanceof UserError) return err;
  if (err instanceof YoutubeError) return new UserError(err.what, err.next, err.message);
  throw err;
}

function clientOf(): Client | null {
  try {
    return readClient(fs.readFileSync(path.join(dataDir, CLIENT), "utf8"));
  } catch {
    return null;
  }
}
function tokenOf(): Token | null {
  const t = readJson<Partial<Token> | null>(TOKEN, null);
  return typeof t?.refreshToken === "string" && typeof t.channel?.id === "string" ? (t as Token) : null;
}
const saveToken = (t: Token) => writeAtomic(path.join(dataDir, TOKEN), JSON.stringify(t, null, 2) + "\n", THIS_USER);

let client = clientOf();
let token = tokenOf();
let api: Api | null = null;
let login: Login | null = null;
let confirm: { refreshToken: string; channel: Channel } | null = null;
let problem: Shown | null = null;

const changed = () => publish("youtube", null);
const shown = ({ id, title, thumb }: Channel): ShownChannel => ({ id, title, ...(thumb ? { thumb } : {}) });

export function connection(): Connection {
  return {
    state: !client ? "none" : !token ? "client" : token.expired ? "expired" : "connected",
    ...(token ? { channel: shown(token.channel) } : {}),
    ...(login ? { login: { url: login.url } } : {}),
    ...(confirm ? { confirm: { channel: shown(confirm.channel), ...(token && token.channel.id !== confirm.channel.id ? { replaces: token.channel.title } : {}) } } : {}),
    ...(problem ? { problem } : {}),
  };
}

// The API as the connected channel; a UserError when there is none.
export function youtubeApi(): Api {
  if (!client || !token) throw new UserError("Máy này chưa nối với kênh YouTube.", "Mở Cài đặt, khối YouTube, để nối kênh.");
  if (token.expired) throw told(new YoutubeError("expired"));
  return (api ??= connect(client, token.refreshToken));
}

// The playlist of the connected channel's uploads (youtubeChannel.ts reads it); null = not connected.
export function uploadsPlaylist(): { channelId: string; uploads: string } | null {
  return token && !token.expired ? { channelId: token.channel.id, uploads: token.channel.uploads } : null;
}

// Whoever calls the API says so when it answers "expired": the pages then ask for a new sign-in.
export function markExpired(): void {
  if (!token || token.expired) return;
  token = { ...token, expired: true };
  saveToken(token);
  api = null;
  changed();
}

// A sign-in nobody will use, taken back at Google. Not while another one is kept: the same person may have made both,
// and Google may take back everything they allowed this key.
function forget(refreshToken: string): void {
  if (!token) void revoke(refreshToken).catch(() => {});
}

const remove = (name: string) => retryHeld(() => fs.rmSync(path.join(dataDir, name), { force: true }));

function stopLogin(): void {
  const l = login;
  login = null;
  l?.cancel();
}

route("GET", "/api/youtube/connection", () => ({ json: connection() }));

// The key file, as text. A sign-in belongs to the key it was made with, so the key only changes while there is none.
route("PUT", "/api/youtube/client", async (req) => {
  const { text } = await req.json<{ text?: unknown }>();
  if (token || confirm) throw new UserError("Máy này đang nối với một kênh.", "Ngắt kết nối trước rồi chọn file khoá khác.");
  let c: Client;
  try {
    c = readClient(typeof text === "string" ? text : "");
  } catch (err) {
    throw told(err);
  }
  stopLogin();
  // only what is used: the file may hold more
  writeAtomic(path.join(dataDir, CLIENT), JSON.stringify({ installed: { client_id: c.clientId, ...(c.clientSecret ? { client_secret: c.clientSecret } : {}) } }, null, 2) + "\n", THIS_USER);
  client = c;
  problem = null;
  changed();
  return { json: connection() };
});

// Starts a sign-in and answers with the page to open. browser = open it in this machine's browser now; without it the
// person copies the address into a private window, where the owner's Google account does not stay behind.
route("POST", "/api/youtube/login", async (req) => {
  const { browser } = await req.json<{ browser?: unknown }>();
  if (!client) throw new UserError("Chưa có file khoá Google.", "Chọn file khoá trước rồi đăng nhập.");
  if (!login) {
    if (confirm) forget(confirm.refreshToken);
    confirm = null;
    problem = null;
    const mine = await startLogin(client);
    // two clicks at once: the first one counts
    if (login) mine.cancel();
    else {
      login = mine;
      mine.done.then(
        (got) => {
          if (login !== mine) return forget(got.refreshToken);
          login = null;
          confirm = got;
          changed();
        },
        (err: unknown) => {
          // cancelled here, or another one took its place
          if (login !== mine) return;
          login = null;
          const e = err instanceof YoutubeError ? err : new YoutubeError("other", String(err));
          problem = { what: e.what, next: e.next, detail: e.message };
          changed();
        },
      );
    }
    changed();
  }
  const url = (login as Login).url;
  if (browser === true) {
    open(url).then(
      (child) => child.on("error", () => {}),
      () => {},
    );
  }
  return { json: connection() };
});

route("POST", "/api/youtube/login/cancel", () => {
  stopLogin();
  changed();
  return { json: connection() };
});

// Is it the right channel? id = the one the page showed. Only now is the sign-in kept.
route("POST", "/api/youtube/confirm", async (req) => {
  const { id, yes } = await req.json<{ id?: unknown; yes?: unknown }>();
  if (!confirm || confirm.channel.id !== id) throw new UserError("Lần đăng nhập này không còn chờ xác nhận.", "Xem lại khối YouTube, rồi đăng nhập lại nếu cần.");
  const got = confirm;
  if (yes === true) {
    saveToken(got);
    token = got;
    api = null;
  } else forget(got.refreshToken);
  confirm = null;
  changed();
  return { json: connection() };
});

// The sign-in is taken back at Google and removed here; the key file stays.
route("POST", "/api/youtube/disconnect", async () => {
  stopLogin();
  const t = token;
  remove(TOKEN);
  token = null;
  api = null;
  if (confirm) forget(confirm.refreshToken);
  confirm = null;
  problem = null;
  changed();
  let revoked = true;
  if (t) {
    try {
      await revoke(t.refreshToken);
    } catch {
      revoked = false;
    }
  }
  return { json: { connection: connection(), revoked } };
});
