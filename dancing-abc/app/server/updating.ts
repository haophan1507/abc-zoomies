// The app updating itself (system.ts) and the changes the user makes meanwhile must never meet: while an update
// runs, every request that writes a script, its name or a word picture, and every new job, is refused in plain
// words; an update waits for the writes already under way before it touches any file. The same writes wait while
// Claude changes the app (holdWrites).
import { UserError } from "./http.ts";

let on = false;
let writes = 0;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const isUpdating = () => on;

export function refuseWhileUpdating(): void {
  if (on) throw new UserError("Ứng dụng đang cập nhật.", "Đợi xong rồi làm lại.");
}

// Why the app's own writes of the user's files wait besides an update: a Claude turn that may change the same files
// runs (edits.ts), so that what the turn changed is only Claude's. null = none.
let held: { what: string; next: string } | null = null;

export function holdWrites(why: { what: string; next: string } | null): void {
  held = why;
}

// A change of the user's files: refused while an update runs (and while a Claude turn runs, unless `chat`: a chat's
// own question, which the chat itself checks), and counted until it is written.
export async function writing<T>(fn: () => T | Promise<T>, chat = false): Promise<T> {
  refuseWhileUpdating();
  if (held && !chat) throw new UserError(held.what, held.next);
  writes++;
  try {
    return await fn();
  } finally {
    writes--;
  }
}

// From here no write starts (set at once, before any await); the ones under way end first. A write that takes too
// long (a stalled upload) makes the update give up rather than wait for ever.
export async function startUpdate(): Promise<void> {
  on = true;
  const until = Date.now() + 30_000;
  while (writes > 0) {
    if (Date.now() > until) {
      on = false;
      throw new UserError("Ứng dụng đang lưu một thay đổi nên chưa cập nhật được.", "Đợi một chút rồi bấm cập nhật lại.");
    }
    await sleep(50);
  }
}

export function endUpdate(): void {
  on = false;
}
