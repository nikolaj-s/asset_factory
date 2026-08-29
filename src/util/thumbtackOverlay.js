import sharp from "sharp";

import { CONFIG } from "../config/config.js";

function clamp(value, minimum, maximum) {
  return Math.min(
    Math.max(value, minimum),
    maximum,
  );
}

function getTopEdgeY(x, artworkWidth, shear) {
  const lastX = Math.max(0, artworkWidth - 1);

  /*
   * makeSkewedArt trims the transformed image. Account for the
   * translation introduced when a negative shear creates negative Y.
   */
  const minimumY = Math.min(
    0,
    shear * lastX,
  );

  return shear * x - minimumY;
}

async function makeThumbtackOverlay(
  skewed,
  artworkLeft,
  artworkTop,
  settings,
) {
  const config =
    CONFIG.texture.thumbtacks ?? {};

  if (!config.enabled) {
    return null;
  }

  const cellWidth = CONFIG.texture.cellWidth;
  const cellHeight = CONFIG.texture.cellHeight;

  const artworkWidth = skewed.width;
  const radius = Math.max(
    0.75,
    Number(config.radius) || 1.8,
  );

  const insetX = Math.max(
    radius,
    Number(config.insetX) || 3,
  );

  const insetY = Math.max(
    0,
    Number(config.insetY) || 1.5,
  );

  const shear = Number(
    settings.matrix?.[1]?.[0],
  ) || 0;

  const leftLocalX = clamp(
    insetX,
    radius,
    Math.max(radius, artworkWidth - radius),
  );

  const rightLocalX = clamp(
    artworkWidth - 1 - insetX,
    radius,
    Math.max(radius, artworkWidth - radius),
  );

  function makePoint(localX) {
    const edgeY = getTopEdgeY(
      localX,
      artworkWidth,
      shear,
    );

    return {
      x: clamp(
        artworkLeft + localX,
        radius,
        cellWidth - radius,
      ),

      y: clamp(
        artworkTop + edgeY + insetY,
        radius,
        cellHeight - radius,
      ),
    };
  }

  const points = [
    makePoint(leftLocalX),
    makePoint(rightLocalX),
  ];

  const colour =
    config.colour ?? "#a62d2d";

  const rimColour =
    config.rimColour ?? "#641919";

  const highlightColour =
    config.highlightColour ?? "#ffd0c7";

  const shadowColour =
    config.shadowColour ?? "#000000";

  const shadowOpacity =
    config.shadowOpacity ?? 0.35;

  const shadowOffsetX =
    config.shadowOffsetX ?? 0.7;

  const shadowOffsetY =
    config.shadowOffsetY ?? 0.8;

  const workingScale = 4;

  const circles = points
    .map(({ x, y }) => `
      <circle
        cx="${x + shadowOffsetX}"
        cy="${y + shadowOffsetY}"
        r="${radius}"
        fill="${shadowColour}"
        fill-opacity="${shadowOpacity}"
      />

      <circle
        cx="${x}"
        cy="${y}"
        r="${radius}"
        fill="${rimColour}"
      />

      <circle
        cx="${x}"
        cy="${y}"
        r="${radius * 0.72}"
        fill="${colour}"
      />

      <circle
        cx="${x - radius * 0.25}"
        cy="${y - radius * 0.25}"
        r="${radius * 0.2}"
        fill="${highlightColour}"
        fill-opacity="0.9"
      />
    `)
    .join("");

  const svg = Buffer.from(`
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="${cellWidth * workingScale}"
      height="${cellHeight * workingScale}"
      viewBox="0 0 ${cellWidth} ${cellHeight}"
    >
      ${circles}
    </svg>
  `);

  return sharp(svg)
    .resize({
      width: cellWidth,
      height: cellHeight,
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toBuffer();
}

export default makeThumbtackOverlay;