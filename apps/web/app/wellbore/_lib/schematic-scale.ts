import { depthY } from "./model";

const minimumToolHeight = 28;

export function schematicScale(
  min: number,
  max: number,
  baseHeight: number,
  tools: { topMD: number; bottomMD: number }[] = [],
) {
  const linear = (md: number) => depthY(md - min, max - min, baseHeight);
  // Add space only inside short intervals. All layers share the same depth mapping.
  const stretches = tools.flatMap(({ topMD, bottomMD }) => {
    const top = Math.max(min, topMD);
    const bottom = Math.min(max, bottomMD);
    if (bottom <= top) return [];
    const extra = minimumToolHeight - (linear(bottom) - linear(top));
    return extra > 0 ? [{ top, bottom, extra }] : [];
  });
  function y(md: number) {
    let position = linear(md);
    for (const { top, bottom, extra } of stretches) {
      if (md <= top) continue;
      position += md >= bottom ? extra : extra * ((md - top) / (bottom - top));
    }
    return position;
  }
  return {
    height: baseHeight + stretches.reduce((sum, s) => sum + s.extra, 0),
    adjusted: stretches.length > 0,
    y,
  };
}
