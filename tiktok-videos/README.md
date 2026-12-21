# Vidéos TikTok — Remotion + Motionlab

Projet [Remotion](https://www.remotion.dev) en format vertical **1080×1920, 30 fps** (TikTok / Reels / Shorts),
avec les 16 composants d'animation [Motionlab](https://www.npmjs.com/package/motionlab) (Tailwind v4).

## Commandes

```bash
npm install
npm run dev      # Remotion Studio : aperçu et édition des props
npm run render   # exporte out/tiktok.mp4
```

## Construire une vidéo

Modifie la `defaultTimeline` dans `src/Composition.tsx` : chaque entrée est une scène
(`component`, `duration` en frames, `props`). La durée totale est calculée automatiquement.

Composants disponibles et leurs props : `src/components/motionlab/components.json`
(BigText, HeroCentered, TypingText, StackCards, GradientTextReveal, SplitTextReveal,
TextMaskReveal, FloatingCard, ImageFullscreen, ImageParallax, ImageZoomFocus,
ImageBlurToSharp, ImageWithText, SlideCarousel, WindowMockup, OutroCentered).

Les images se placent dans `public/` et s'utilisent avec `staticFile("mon-image.jpg")`.

Pour réinstaller les composants : `npx motionlab add all` (copie dans `src/components/motionlab/`).
