import { CalculateMetadataFunction, Composition, staticFile } from "remotion";
import { ALL_FORMATS, Input, UrlSource } from "mediabunny";
import { DancingABC } from "./DancingABC";
import { Measure } from "./googly/Measure";
import { circleDurationFrames, circleSchema, defaultCircleProps, LetterCircle } from "./circle/LetterCircle";
import { defaultSproutProps, SproutABC, sproutDurationFrames, sproutSchema } from "./sprout/SproutABC";
import { buildTimeline, defaultSongProps, FPS, songSchema, type SongProps } from "./song";
import { AlphabetVideo, alphabetSchemaFor, cuesOf, defaultAlphabetProps, groupsOf, type AlphabetProps } from "./engine/AlphabetVideo";
import { musicCutWarning, timedDurationFrames } from "./engine/timeline";
import type { SetDef } from "./engine/types";
import { SETS } from "./sets/registry";
import { SongProblems } from "./engine/scenes/SongProblems";
import { SongVideo, songVideoSchema, type SongVideoProps } from "./engine/SongVideo";
import { CHOREOS } from "./engine/song/choreo";
import { songDurationFrames } from "./engine/song/plan";
import { PAIRINGS } from "./songs/registry";
import { anySongSchema, resolveSong, type AnySongProps } from "./songs/resolve";
import { wordMismatches } from "./songtools/check";

const getAudioDuration = async (src: string) => {
  const input = new Input({ formats: ALL_FORMATS, source: new UrlSource(src) });
  const sec = await input.computeDuration();
  input.dispose();
  return sec;
};

// Duration follows the music file when there is one, otherwise the beat plan.
const calculateMetadata: CalculateMetadataFunction<SongProps> = async ({ props }) => {
  const musicSec = props.musicFile ? await getAudioDuration(staticFile(props.musicFile)) : null;
  return { durationInFrames: buildTimeline(props, FPS, musicSec).totalFrames };
};

// Alphabet sets: duration follows the music file when there is one, otherwise the cue timeline.
const alphabetMetadata =
  (set: SetDef): CalculateMetadataFunction<AlphabetProps> =>
  async ({ props }) => {
    const cues = cuesOf(set, props.cues);
    if (!props.musicFile) return { durationInFrames: timedDurationFrames(cues, props.bpm, props.firstBeatSec, FPS) };
    const musicSec = await getAudioDuration(staticFile(props.musicFile));
    const warning = musicCutWarning(cues, props.bpm, props.firstBeatSec, musicSec, groupsOf(set));
    if (warning) console.warn(warning);
    return { durationInFrames: Math.floor(musicSec * FPS) };
  };

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition id="GooglyMeasure" component={Measure} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{ from: 0 }} />
    {SETS.map((set) => {
      const defaults = defaultAlphabetProps(set);
      return (
        <Composition
          key={set.id}
          id={`Set-${set.id}`}
          component={(p: AlphabetProps) => <AlphabetVideo set={set} {...p} />}
          durationInFrames={timedDurationFrames(cuesOf(set, null), defaults.bpm, defaults.firstBeatSec, FPS)}
          fps={FPS}
          width={1920}
          height={1080}
          schema={alphabetSchemaFor(set)}
          defaultProps={defaults}
          calculateMetadata={alphabetMetadata(set)}
        />
      );
    })}
    {/* any song with any letter set: `npm run render:song` (and `npm run make`) pass the map, set and choreography as props */}
    <Composition
      id="Song"
      component={(props: AnySongProps) => {
        const { set, choreo } = resolveSong(props);
        return <SongVideo set={set} map={props.map} choreo={choreo} showCues={props.showCues} />;
      }}
      durationInFrames={songDurationFrames(PAIRINGS[0].map, FPS)}
      fps={FPS}
      width={1920}
      height={1080}
      schema={anySongSchema}
      defaultProps={{ map: PAIRINGS[0].map, set: PAIRINGS[0].set, choreo: PAIRINGS[0].choreo, showCues: false }}
      calculateMetadata={({ props }) => {
        const { set } = resolveSong(props);
        // sprite art is drawn for the set's own words: say where the song sings something else
        if (set.character.kind === "sprite") {
          const diff = wordMismatches(props.map, set.letters.map((l) => l.word));
          if (diff.length) console.warn(`từ trong bài khác hình của bộ chữ ${set.id} — ${diff.join("; ")}`);
        }
        return { durationInFrames: songDurationFrames(props.map, FPS) };
      }}
    />
    {PAIRINGS.map((p) => {
      const set = SETS.find((s) => s.id === p.set);
      const choreo = CHOREOS[p.choreo];
      if (!set) throw new Error(`songs/registry.ts: no letter set "${p.set}"`);
      if (!choreo) throw new Error(`songs/registry.ts: no choreography "${p.choreo}"`);
      if (p.problem) {
        // the map file has a bad field: keep the composition in the list and say what to fix
        const problem = p.problem;
        return (
          <Composition
            key={`${p.song}-${p.set}`}
            id={`Song-${p.song}-${p.set}`}
            component={() => <SongProblems solid title="Không đọc được bản đồ bài hát:" problems={[problem]} />}
            durationInFrames={FPS * 4}
            fps={FPS}
            width={1920}
            height={1080}
          />
        );
      }
      return (
        <Composition
          key={`${p.song}-${p.set}`}
          id={`Song-${p.song}-${p.set}`}
          component={(props: SongVideoProps) => <SongVideo set={set} map={p.map} choreo={choreo} {...props} />}
          durationInFrames={songDurationFrames(p.map, FPS)}
          fps={FPS}
          width={1920}
          height={1080}
          schema={songVideoSchema}
          defaultProps={{ showCues: false }}
          calculateMetadata={() => {
            // sprite art is drawn for the set's own words: say where the song sings something else
            if (set.character.kind === "sprite") {
              const diff = wordMismatches(p.map, set.letters.map((l) => l.word));
              if (diff.length) console.warn(`Song-${p.song}-${p.set}: từ trong bài khác hình của bộ chữ — ${diff.join("; ")}`);
            }
            return {};
          }}
        />
      );
    })}
    <Composition
      id="SproutABC"
      component={SproutABC}
      durationInFrames={sproutDurationFrames(defaultSproutProps, FPS)}
      fps={FPS}
      width={1920}
      height={1080}
      schema={sproutSchema}
      defaultProps={defaultSproutProps}
      calculateMetadata={({ props }) => ({ durationInFrames: sproutDurationFrames(props, FPS) })}
    />
    <Composition
      id="LetterCircle"
      component={LetterCircle}
      durationInFrames={circleDurationFrames(defaultCircleProps, FPS)}
      fps={FPS}
      width={1920}
      height={1080}
      schema={circleSchema}
      defaultProps={defaultCircleProps}
      calculateMetadata={({ props }) => ({ durationInFrames: circleDurationFrames(props, FPS) })}
    />
    <Composition
      id="DancingABC"
      component={DancingABC}
      durationInFrames={600}
      fps={FPS}
      width={1920}
      height={1080}
      schema={songSchema}
      defaultProps={defaultSongProps}
      calculateMetadata={calculateMetadata}
    />
    </>
  );
};
