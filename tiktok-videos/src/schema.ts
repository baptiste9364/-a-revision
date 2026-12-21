export type TimelineItem = {
  /** Nom d'un composant présent dans components/motionlab/registry.ts */
  component: string;
  /** Durée de la scène, en frames (30 fps → 30 = 1 seconde) */
  duration: number;
  props?: Record<string, unknown>;
};
