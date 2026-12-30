// Width and height are in points, inside the system safe area.
export function workspace(width: number, height: number, fontScale = 1) {
  const phone = width < 600;
  const rail = phone ? 0 : width < 1100 ? 76 : 84;
  const docked = width >= 1024 && width >= height && height >= 500;
  const cartWidth = docked
    ? Math.min(
        452,
        Math.max(
          344,
          Math.round(width * 0.31),
          Math.round(316 * Math.min(fontScale, 1.3)),
        ),
      )
    : Math.min(width - rail, 464);
  const menuWidth = width - rail - (docked ? cartWidth : 0);
  return {
    width,
    height,
    fontScale,
    phone,
    rail,
    docked,
    cartWidth,
    menuWidth,
  };
}

// A browser shrinks the visible height for the on-screen keyboard. Deciding the
// layout from that would remount the bill and close whatever is being typed in.
export const stableHeight = (visible: number, page = 0) =>
  Math.max(visible, page);

function grid(width: number, minimum: number, limit: number) {
  const padding = width < 480 ? 12 : width < 880 ? 16 : 20;
  const gap = width < 480 ? 8 : 12;
  const inner = width - padding * 2;
  const columns = Math.max(
    1,
    Math.min(limit, Math.floor((inner + gap) / (minimum + gap))),
  );
  const tile = Math.floor((inner - gap * (columns - 1)) / columns);
  return { columns, tile, gap, padding };
}

// `large` is the cashier's choice of bigger pictures, so fewer cards per row.
export function menuGrid(width: number, fontScale = 1, large = false) {
  const minimum = large ? 260 : width < 480 ? 136 : 166;
  const metrics = grid(width, minimum * Math.max(1, fontScale), 5);
  const imageHeight = Math.max(
    88,
    Math.min(
      large ? 240 : 180,
      Math.round(metrics.tile * (large ? 0.7 : 0.63)),
    ),
  );
  return { ...metrics, imageHeight };
}

export function tableGrid(width: number, fontScale = 1) {
  return grid(width, (width < 480 ? 136 : 164) * Math.max(1, fontScale), 4);
}
