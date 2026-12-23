export function phase(angle: number, index: number) {
  const theta = angle + (index * 2 * Math.PI) / 3;
  return { fraction: (1 - Math.cos(theta)) / 2, suction: Math.sin(theta) > 0 };
}
