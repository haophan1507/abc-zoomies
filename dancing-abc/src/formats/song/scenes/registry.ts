// Scene registry: every way a shot can be staged, by kind and style name.
// To add a style: write the scene (props: SceneProps), add it here and to STYLES in song/options.ts (its name on the
// app's page, and its picture public/choices/song/<kind>-<style>.jpg), and name it in a choreography (song/choreo.ts).
import React from "react";
import type { ShotKind } from "../choreo";
import type { Shot } from "../plan";
import { ActDrop, ActPop, ActRun } from "./ActLetter";
import { Countdown } from "./Countdown";
import { Fireworks } from "./Fireworks";
import { GroupCircle } from "./GroupCircle";
import { GroupParade } from "./GroupParade";
import { GroupRow } from "./GroupRow";
import { GroupWave } from "./GroupWave";
import { Intro } from "../../../kit/acts/Intro";
import { LetterBalloon } from "./LetterBalloon";
import { LetterPop } from "./LetterPop";
import { LetterScene } from "../../../kit/acts/LetterScene";
import { LetterSlide } from "./LetterSlide";
import { Party } from "./Party";
import { Recite } from "./Recite";
import { ZoomChorus } from "./ZoomChorus";
import { ZoomParty } from "./ZoomParty";
import { FinaleGroups } from "./FinaleGroups";
import { FinaleLiftoff } from "./FinaleLiftoff";
import { GroupFerris } from "./GroupFerris";
import { GroupJumpRope } from "./GroupJumpRope";
import { IntroCurtain } from "./IntroCurtain";
import { IntroRunBy } from "./IntroRunBy";
import { LetterChute } from "./LetterChute";
import { LetterDoor } from "./LetterDoor";
import { LetterZoom } from "./LetterZoom";
import { ReciteBoxes } from "./ReciteBoxes";
import { ReciteRainbow } from "./ReciteRainbow";
import { ReciteTrain } from "./ReciteTrain";
import { FinaleBus } from "./FinaleBus";
import { FinaleStageBow } from "./FinaleStageBow";
import { GroupConga } from "./GroupConga";
import { GroupHideSeek } from "./GroupHideSeek";
import { GroupSeesaw } from "./GroupSeesaw";
import { IntroGiftBox } from "./IntroGiftBox";
import { IntroSunrise } from "./IntroSunrise";
import { LetterRocket } from "./LetterRocket";
import { LetterSpotlight } from "./LetterSpotlight";
import { LetterUmbrella } from "./LetterUmbrella";
import { ReciteBubbles } from "./ReciteBubbles";
import { RecitePiano } from "./RecitePiano";
import { ReciteStairs } from "./ReciteStairs";
import { IntroBalloons } from "./IntroBalloons";
import { IntroBook } from "./IntroBook";
import { IntroTrain } from "./IntroTrain";
import { IntroRocket } from "./IntroRocket";
import { IntroEgg } from "./IntroEgg";
import { IntroRainbow } from "./IntroRainbow";
import { IntroKnock } from "./IntroKnock";
import { IntroBubbles } from "./IntroBubbles";
import { IntroMagicHat } from "./IntroMagicHat";
import { IntroHotAir } from "./IntroHotAir";
import { IntroChalk } from "./IntroChalk";
import { IntroBlocks } from "./IntroBlocks";
import { IntroLights } from "./IntroLights";
import { IntroFlowers } from "./IntroFlowers";
import { ReciteClothesline } from "./ReciteClothesline";
import { ReciteBalloons } from "./ReciteBalloons";
import { ReciteFlowers } from "./ReciteFlowers";
import { ReciteWindows } from "./ReciteWindows";
import { ReciteStars } from "./ReciteStars";
import { ReciteLilyPads } from "./ReciteLilyPads";
import { ReciteEggs } from "./ReciteEggs";
import { ReciteConveyor } from "./ReciteConveyor";
import { ReciteClouds } from "./ReciteClouds";
import { ReciteDrums } from "./ReciteDrums";
import { ReciteBoats } from "./ReciteBoats";
import { ReciteLanterns } from "./ReciteLanterns";
import { ReciteCards } from "./ReciteCards";
import { LetterCar } from "./LetterCar";
import { LetterSpring } from "./LetterSpring";
import { LetterCloud } from "./LetterCloud";
import { LetterSkate } from "./LetterSkate";
import { LetterBoat } from "./LetterBoat";
import { LetterFrame } from "./LetterFrame";
import { LetterSwing } from "./LetterSwing";
import { GroupPyramid } from "./GroupPyramid";
import { GroupCarousel } from "./GroupCarousel";
import { GroupCoaster } from "./GroupCoaster";
import { GroupTrampoline } from "./GroupTrampoline";
import { GroupBand } from "./GroupBand";
import { GroupTugOfWar } from "./GroupTugOfWar";
import { GroupKites } from "./GroupKites";
import { GroupDisco } from "./GroupDisco";
import { GroupRowBoat } from "./GroupRowBoat";
import { GroupSwings } from "./GroupSwings";
import { FinaleTrain } from "./FinaleTrain";
import { FinaleCake } from "./FinaleCake";
import { FinalePhoto } from "./FinalePhoto";
import { FinaleGoodnight } from "./FinaleGoodnight";
import { FinaleRocket } from "./FinaleRocket";
import { FinaleHotAir } from "./FinaleHotAir";
import { FinaleShip } from "./FinaleShip";
import { FinaleRainbow } from "./FinaleRainbow";
import { FinaleStarShower } from "./FinaleStarShower";
import { FinaleMarching } from "./FinaleMarching";
import { FinaleTrophy } from "./FinaleTrophy";
import { FinaleBubbles } from "./FinaleBubbles";
import { FinaleLanterns } from "./FinaleLanterns";

/** t = beats since the shot started (negative while a letter is still on its way in) */
export type SceneProps = { shot: Shot; t: number };

const h = React.createElement;
const Title: React.FC<SceneProps> = ({ shot, t }) => h(Intro, { t, len: shot.beats });
const LetterDrop: React.FC<SceneProps> = ({ shot, t }) => h(LetterScene, { i: shot.letter ?? 0, b: t, len: shot.beats, word: shot.word ?? "", hi: shot.hi, move: shot.move, cues: shot.cues });

export const SCENES: Record<ShotKind, Record<string, React.FC<SceneProps>>> = {
  intro: { title: Title, countdown: Countdown, curtain: IntroCurtain, runBy: IntroRunBy, sunrise: IntroSunrise, giftBox: IntroGiftBox, balloons: IntroBalloons, book: IntroBook, train: IntroTrain, rocket: IntroRocket, egg: IntroEgg, rainbow: IntroRainbow, knock: IntroKnock, bubbles: IntroBubbles, magicHat: IntroMagicHat, hotAir: IntroHotAir, chalk: IntroChalk, blocks: IntroBlocks, lights: IntroLights, flowers: IntroFlowers },
  recite: { rows: Recite, train: ReciteTrain, boxes: ReciteBoxes, rainbow: ReciteRainbow, stairs: ReciteStairs, bubbles: ReciteBubbles, piano: RecitePiano, clothesline: ReciteClothesline, balloons: ReciteBalloons, flowers: ReciteFlowers, windows: ReciteWindows, stars: ReciteStars, lilyPads: ReciteLilyPads, eggs: ReciteEggs, conveyor: ReciteConveyor, clouds: ReciteClouds, drums: ReciteDrums, boats: ReciteBoats, lanterns: ReciteLanterns, cards: ReciteCards },
  letter: { drop: LetterDrop, slide: LetterSlide, pop: LetterPop, balloon: LetterBalloon, actDrop: ActDrop, actRun: ActRun, actPop: ActPop, door: LetterDoor, chute: LetterChute, far: LetterZoom, spotlight: LetterSpotlight, rocket: LetterRocket, umbrella: LetterUmbrella, car: LetterCar, spring: LetterSpring, cloud: LetterCloud, skate: LetterSkate, boat: LetterBoat, frame: LetterFrame, swing: LetterSwing },
  group: { row: GroupRow, wave: GroupWave, circle: GroupCircle, parade: GroupParade, zoomChorus: ZoomChorus, ferris: GroupFerris, jumpRope: GroupJumpRope, seesaw: GroupSeesaw, conga: GroupConga, hideSeek: GroupHideSeek, pyramid: GroupPyramid, carousel: GroupCarousel, coaster: GroupCoaster, trampoline: GroupTrampoline, band: GroupBand, tugOfWar: GroupTugOfWar, kites: GroupKites, disco: GroupDisco, rowBoat: GroupRowBoat, swings: GroupSwings },
  finale: { party: Party, fireworks: Fireworks, zoomParty: ZoomParty, groups: FinaleGroups, liftoff: FinaleLiftoff, bus: FinaleBus, stageBow: FinaleStageBow, train: FinaleTrain, cake: FinaleCake, photo: FinalePhoto, goodnight: FinaleGoodnight, rocket: FinaleRocket, hotAir: FinaleHotAir, ship: FinaleShip, rainbow: FinaleRainbow, starShower: FinaleStarShower, marching: FinaleMarching, trophy: FinaleTrophy, bubbles: FinaleBubbles, lanterns: FinaleLanterns },
};

const warned = new Set<string>();
/** The scene for a shot; an unknown style name falls back to the first style of its kind. */
export const sceneFor = (shot: Shot): React.FC<SceneProps> => {
  const kind = SCENES[shot.kind];
  const scene = kind[shot.scene];
  if (scene) return scene;
  const key = `${shot.kind}.${shot.scene}`;
  if (!warned.has(key)) {
    warned.add(key);
    console.warn(`unknown scene style "${key}", using "${Object.keys(kind)[0]}"`);
  }
  return Object.values(kind)[0];
};
