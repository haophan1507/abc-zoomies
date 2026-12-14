// The video of a format from its props, with the mistakes of its script on top: what the `<format>` composition draws
// (Root.tsx) and what the app's page plays in its preview. An unknown set or option value draws a solid error screen
// instead of throwing, so a preview with a bad choice says what is wrong.
import React from "react";
import { Problems } from "../kit/acts/Problems";
import { resolveVideo, type AnyVideoProps } from "./registry";

// banner = draw the script's mistakes over the video (default); the app's review page lists them itself.
export const FormatVideo: React.FC<AnyVideoProps & { format: string; banner?: boolean }> = ({ format: id, banner = true, ...props }) => {
  let resolved: ReturnType<typeof resolveVideo>;
  try {
    resolved = resolveVideo(id, props);
  } catch (e) {
    return <Problems solid title="Không vẽ được video:" problems={[(e as Error).message]} />;
  }
  const { format: f, set, options } = resolved;
  // The banner is drawn in renders too, on purpose.
  return (
    <>
      <f.Video script={props.script} set={set} options={options} debug={props.debug} />
      {banner ? <Problems title="Kịch bản có lỗi, sửa trong file .json rồi lưu lại:" problems={f.problems(props.script)} /> : null}
    </>
  );
};
