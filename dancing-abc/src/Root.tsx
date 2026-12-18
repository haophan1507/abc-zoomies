// The list of videos: for every format, one composition that takes any script with any letter set (`<format>`, what the
// render command uses), and one per script of the format's library (`<format>-<script>-<set>`, for the Studio).
import React from "react";
import { Composition } from "remotion";
import { z } from "zod";
import { Problems } from "./kit/acts/Problems";
import { SetThumb } from "./kit/acts/SetThumb";
import { FormatVideo } from "./formats/FormatVideo";
import { ThumbnailStill } from "./formats/ThumbnailStill";
import { FORMATS, FPS, propsSchema, type AnyFormat, type AnyVideoProps } from "./formats/registry";
import type { LibraryItem } from "./formats/types";
import { SETS } from "./sets/registry";

const SIZE = { fps: FPS, width: 1920, height: 1080 };
const debugSchema = z.object({ debug: z.boolean() });

const warn = (id: string, f: AnyFormat, script: unknown, setId: string) => {
  const set = SETS.find((s) => s.id === setId);
  for (const w of (set && f.warnings?.(script, set)) || []) console.warn(`${id}: ${w}`);
};

/** `<format>`: the script, set and options come in as props */
const anyVideo = (f: AnyFormat) => {
  // opens with the first script of the library that can be read; a format with none still gets its composition
  const first = f.library.find((i) => f.schema.safeParse(i.script).success) ?? { script: f.sample, set: SETS[0].id, options: {} };
  const defaults: AnyVideoProps = { script: first.script, set: first.set, options: { ...f.defaultOptions, ...first.options }, debug: false };
  return (
    <Composition
      key={f.id}
      id={f.id}
      component={(props: AnyVideoProps) => <FormatVideo format={f.id} {...props} />}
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
      component={({ debug }: { debug: boolean }) => <FormatVideo format={f.id} script={script} set={set.id} options={options} debug={debug} />}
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

// `set-thumb`: a still of one letter set, for the small picture of its tile (scripts/sets/thumbs.mjs)
const thumbSchema = z.object({ set: z.string() });
const setThumb = (
  <Composition
    id="set-thumb"
    component={({ set }: { set: string }) => {
      const def = SETS.find((s) => s.id === set);
      return def ? <SetThumb set={def} /> : <Problems solid title="Không có bộ chữ:" problems={[set]} />;
    }}
    durationInFrames={60}
    {...SIZE}
    schema={thumbSchema}
    defaultProps={{ set: SETS[0].id }}
  />
);

// `thumbnail`: the YouTube thumbnail of any script with any letter set (scripts/lib/thumbnail.mjs)
const thumbnail = (
  <Composition
    id="thumbnail"
    component={ThumbnailStill}
    durationInFrames={60}
    {...SIZE}
    schema={z.object({ format: z.string(), scriptId: z.string(), name: z.string(), script: z.unknown(), set: z.string(), options: z.record(z.string(), z.unknown()) })}
    defaultProps={{ format: FORMATS[0].id, scriptId: "sample", name: "Alphabet Song", script: FORMATS[0].sample, set: SETS[0].id, options: FORMATS[0].defaultOptions }}
  />
);

export const RemotionRoot: React.FC = () => (
  <>
    {setThumb}
    {thumbnail}
    {FORMATS.map((f) => (
      <React.Fragment key={f.id}>
        {anyVideo(f)}
        {f.library.map((item) => libraryVideo(f, item))}
      </React.Fragment>
    ))}
  </>
);
