import { config } from "@remotion/eslint-config-flat";

export default [
  ...config,
  // The page's components are not video: a CSS transition there is not driven by a frame and cannot flicker a render.
  { files: ["src/ui/**"], rules: { "@remotion/non-pure-animation": "off" } },
];
