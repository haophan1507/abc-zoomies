import { Composition } from "remotion";
import { SETS } from "./sets/registry";
import { SongProblems } from "./engine/scenes/SongProblems";
import { SongVideo, songVideoSchema, type SongVideoProps } from "./engine/SongVideo";
import { CHOREOS } from "./engine/song/choreo";
import { songDurationFrames } from "./engine/song/plan";
import { PAIRINGS } from "./songs/registry";
import { anySongSchema, resolveSong, type AnySongProps } from "./songs/resolve";
import { wordMismatches } from "./songtools/check";

const FPS = 30;

export const RemotionRoot: React.FC = () => {
  return (
    <>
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
    </>
  );
};
