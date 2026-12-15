// Room on the disk, said in plain words before a job writes a big file.
import fs from "node:fs";

/** "1,2 GB", "350 MB" */
export const sizeText = (bytes) => {
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
};

/** free bytes on the disk that holds `dir`; null when the system does not say */
export const freeBytes = (dir) => {
  try {
    const s = fs.statfsSync(dir);
    return s.bavail * s.bsize;
  } catch {
    return null;
  }
};

/** what to tell the user when `need` bytes do not fit on the disk of `dir` (Vietnamese); null when they do */
export const spaceProblem = (dir, need) => {
  const free = freeBytes(dir);
  if (free === null || free >= need) return null;
  return `Máy còn trống ${sizeText(free)}, cần khoảng ${sizeText(need)} để ghép. Xoá bớt video không cần (hoặc dọn ổ đĩa) rồi ghép lại.`;
};
