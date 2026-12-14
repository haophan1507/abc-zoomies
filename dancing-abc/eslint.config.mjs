import { config } from "@remotion/eslint-config-flat";

export default [
  // Not the project's code: this machine's data (the app's chats, queue, and caches a server of an older version kept
  // there), the built page and the rendered videos.
  { ignores: ["app/data/**", "app/web/dist/**", "out/**"] },
  ...config,
  // The page's components are not video: a CSS transition there is not driven by a frame and cannot flicker a render.
  { files: ["src/ui/**"], rules: { "@remotion/non-pure-animation": "off" } },
];
