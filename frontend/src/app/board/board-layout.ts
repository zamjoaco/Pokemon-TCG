/** The scene is drawn once at this size and scaled to the window (DESIGN.md, "Match board"). */
export const SCENE = { width: 1310, height: 714, halfwayY: 340 };

/** From this ratio on, the arena and the scene stop widening and the sides are filled. */
const MAX_RATIO = 21 / 9;

/** The arena art: its size and the height of its halfway line. */
const ART = { width: 1262, height: 848, halfwayY: 455.5 };

export interface BoardLayout {
  /** The window is wider than the arena, so there are sides to fill. */
  wide: boolean;
  /** CSS custom properties for the board. */
  vars: Record<string, string>;
}

/** Pins the halfway line of the art to the one of the scene, so each side stays on its half in any window. */
export function boardLayout(width: number, height: number): BoardLayout {
  const frame = Math.min(width, height * MAX_RATIO);
  const scale = Math.min(frame / SCENE.width, height / SCENE.height);
  const line = height / 2 + (SCENE.halfwayY - SCENE.height / 2) * scale;
  const art = Math.max(
    frame / ART.width,
    line / ART.halfwayY,
    (height - line) / (ART.height - ART.halfwayY),
  );
  return {
    wide: frame < width,
    vars: {
      '--scale': `${scale}`,
      '--frame-w': `${frame}px`,
      // Free room around the scene, in scene units: the controls move out to use it.
      '--edge': `${(height / scale - SCENE.height) / 2}px`,
      '--side': `${(frame / scale - SCENE.width) / 2}px`,
      '--arena-w': `${ART.width * art}px`,
      '--arena-x': `${(frame - ART.width * art) / 2}px`,
      '--arena-y': `${line - ART.halfwayY * art}px`,
    },
  };
}
