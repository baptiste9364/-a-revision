import { AbsoluteFill, CalculateMetadataFunction, Composition } from "remotion";
import { ManagerComponent } from "./components/motionlab/ManagerComponent";
import type { TimelineItem } from "./schema";

// Format TikTok / Reels / Shorts : vertical 9:16
const FPS = 30;
const WIDTH = 1080;
const HEIGHT = 1920;

type Props = { timeline: TimelineItem[] };

// Modifie ce tableau pour construire ta vidéo, scène par scène.
// Liste des composants et de leurs props : src/components/motionlab/components.json
const defaultTimeline: TimelineItem[] = [
  { component: "HeroCentered", duration: 75, props: { title: "Ta vidéo TikTok", subtitle: "faite avec Motionlab" } },
  { component: "BigText", duration: 45, props: { text: "Stop" } },
  { component: "TypingText", duration: 75, props: { text: "Voici une astuce en 15 secondes…" } },
  { component: "StackCards", duration: 90, props: { items: ["Idée", "Script", "Montage"] } },
  { component: "GradientTextReveal", duration: 60, props: { text: "Résultat ✨" } },
  { component: "OutroCentered", duration: 60, props: { text: "Abonne-toi !" } },
];

const calculateMetadata: CalculateMetadataFunction<Props> = ({ props }) => ({
  durationInFrames: Math.max(1, props.timeline.reduce((sum, s) => sum + s.duration, 0)),
});

export const MyComposition = () => (
  <Composition
    id="TikTok"
    component={TikTokVideo}
    durationInFrames={1}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    defaultProps={{ timeline: defaultTimeline }}
    calculateMetadata={calculateMetadata}
  />
);

export const TikTokVideo: React.FC<Props> = ({ timeline }) => (
  <AbsoluteFill className="bg-white">
    <ManagerComponent timeline={timeline} />
  </AbsoluteFill>
);
