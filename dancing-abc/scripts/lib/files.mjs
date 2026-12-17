// Writing and removing files on a machine where another program may hold them open. On Windows a
// file open in another program (a video player, an editor, a virus scan, a sync folder) refuses to be
// renamed over or removed, for a moment or for as long as that program keeps it.
import crypto from "node:crypto";
import fs from "node:fs";

/** the error of a file held open by another program */
export const isHeld = (err) => ["EPERM", "EBUSY", "EACCES"].includes(err?.code);

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

/** fn(), tried again for about a second while the file is held; then the last error is thrown */
export const retryHeld = (fn) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return fn();
    } catch (err) {
      if (!isHeld(err) || attempt === 5) throw err;
      pause(100 * attempt);
    }
  }
};

/** written to a temporary file of its own first, then renamed over, so a crash never leaves half a file; mode = who may read it (0o600: this user only) */
export const writeAtomic = (file, data, mode) => {
  const tmp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tmp, data, { mode });
    retryHeld(() => fs.renameSync(tmp, file));
  } finally {
    fs.rmSync(tmp, { force: true });
  }
};
