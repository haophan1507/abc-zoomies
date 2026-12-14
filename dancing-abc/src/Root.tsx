// The list of videos: for every format, one composition that takes any script with any letter set (`<format>`, what the
// render command uses), and one per script of the format's library (`<format>-<script>-<set>`, for the Studio).
import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Problems } from "./kit/acts/Problems";
import { FORMATS, FPS, propsSchema, resolveVideo, type AnyFormat, type AnyVideoProps } from "./formats/registry";
import type { LibraryItem } from "./formats/types";
import type { SetDef } from "./kit/types";
import { SETS } from "./sets/registry";

const SIZE = { fps: FPS, width: 1920, height: 1080 };
const debugSchema = z.object({ debug: z.boolean() });

const warn = (id: string, f: AnyFormat, script: unknown, setId: string) => {
  const set = SETS.find((s) => s.id === setId);
  for (const w of (set && f.warnings?.(script, set)) || []) console.warn(`${id}: ${w}`);
};

/** The video of a format with the mistakes of its script on top. The banner is drawn in renders too, on purpose. */
const Video: React.FC<{ f: AnyFormat; script: unknown; set: SetDef; options: Record<string, unknown>; debug: boolean }> = ({ f, script, set, options, debug }) => (
  <>
    <f.Video script={script} set={set} options={options} debug={debug} />
    <Problems title="Kịch bản có lỗi, sửa trong file .json rồi lưu lại:" problems={f.problems(script)} />
  </>
);

/** `<format>`: the script, set and options come in as props */
const anyVideo = (f: AnyFormat) => {
  // opens with the first script of the library that can be read; a format with none still gets its composition
  const first = f.library.find((i) => f.schema.safeParse(i.script).success) ?? { script: f.sample, set: SETS[0].id, options: {} };
  const defaults: AnyVideoProps = { script: first.script, set: first.set, options: { ...f.defaultOptions, ...first.options }, debug: false };
  return (
    <Composition
      key={f.id}
      id={f.id}
      component={(props: AnyVideoProps) => {
        const { set, options } = resolveVideo(f.id, props);
        return <Video f={f} script={props.script} set={set} options={options} debug={props.debug} />;
      }}
      durationInFrames={f.durationFrames(first.script, FPS)}
      {...SIZE}
      schema={propsSchema(f)}
      defaultProps={defaults}
      calculateMetadata={({ props }) => {
        warn(f.id, f, props.script, props.set);
        return { durationInFrames: f.durationFrames(props.script, FPS) };
      }}
    />
  );
};

/** `<format>-<script>-<set>`: one script of the library with the set and options it names */
const libraryVideo = (f: AnyFormat, item: LibraryItem) => {
  const id = `${f.id}-${item.id}-${item.set}`;
  const parsed = f.schema.safeParse(item.script);
  const set = SETS.find((s) => s.id === item.set);
  const problems: string[] = [];
  if (!parsed.success) problems.push(`${item.source ?? item.id}: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  if (!set) problems.push(`không có bộ chữ "${item.set}". Các bộ đang có: ${SETS.map((s) => s.id).join(", ")}`);
  const options = { ...f.defaultOptions, ...item.options };
  try {
    f.checkOptions?.(options);
  } catch (e) {
    problems.push((e as Error).message);
  }
  // a script that cannot be read keeps its place in the list and says what to fix; the other compositions are unaffected
  if (!parsed.success || !set || problems.length) {
    return <Composition key={id} id={id} component={() => <Problems solid title="Không đọc được kịch bản:" problems={problems} />} durationInFrames={FPS * 4} {...SIZE} />;
  }
  const script = parsed.data;
  return (
    <Composition
      key={id}
      id={id}
      component={({ debug }: { debug: boolean }) => <Video f={f} script={script} set={set} options={options} debug={debug} />}
      durationInFrames={f.durationFrames(script, FPS)}
      {...SIZE}
      schema={debugSchema}
      defaultProps={{ debug: false }}
      calculateMetadata={() => {
        warn(id, f, script, set.id);
        return {};
      }}
    />
  );
};

export const RemotionRoot: React.FC = () => (
  <>
    {FORMATS.map((f) => (
      <React.Fragment key={f.id}>
        {anyVideo(f)}
        {f.library.map((item) => libraryVideo(f, item))}
      </React.Fragment>
    ))}
  </>
);
