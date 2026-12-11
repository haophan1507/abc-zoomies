import { CalculateMetadataFunction, Composition, staticFile } from "remotion";
import { ALL_FORMATS, Input, UrlSource } from "mediabunny";
import { DancingABC } from "./DancingABC";
import { Measure } from "./googly/Measure";
import { circleDurationFrames, circleSchema, defaultCircleProps, LetterCircle } from "./circle/LetterCircle";
import { defaultSproutProps, SproutABC, sproutDurationFrames, sproutSchema } from "./sprout/SproutABC";
import { buildTimeline, defaultSongProps, FPS, songSchema, type SongProps } from "./song";
import { defaultZoomiesProps, ZoomiesABC, zoomiesDurationFrames, zoomiesSchema } from "./zoomies/ZoomiesABC";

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

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <Composition id="GooglyMeasure" component={Measure} durationInFrames={1} fps={30} width={1920} height={1080} defaultProps={{ from: 0 }} />
    <Composition
      id="ZoomiesABC"
      component={ZoomiesABC}
      durationInFrames={zoomiesDurationFrames(defaultZoomiesProps, FPS)}
      fps={FPS}
      width={1920}
      height={1080}
      schema={zoomiesSchema}
      defaultProps={defaultZoomiesProps}
      calculateMetadata={async ({ props }) => ({
        durationInFrames: props.musicFile ? Math.floor((await getAudioDuration(staticFile(props.musicFile))) * FPS) : zoomiesDurationFrames(props, FPS),
      })}
    />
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
