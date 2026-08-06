import sharp from "sharp";
import { exactCanvas, fileExists, makeSkewedArt, positionByExtending } from "./helperFunctions.js";
import makeTapeOverlay from "./tapeStripHandlers.js";
import { CONFIG } from "../config/config.js";

async function makeCell(input, settings, framePath) {
  const skewed = await makeSkewedArt(input, settings);

  // Anchor both views around the same sprite baseline as the reference.
  const left = Math.round(settings.centerX - skewed.width / 2);
  const top = settings.bottom - skewed.height;

  if (left < 0 || top < 0) {
    throw new Error(
      `Transformed poster does not fit its texture cell: ` +
        `${skewed.width}x${skewed.height} at ${left},${top}`,
    );
  }

  const artworkLayer = await positionByExtending(
    skewed.buffer,
    CONFIG.texture.cellWidth,
    CONFIG.texture.cellHeight,
    left,
    top,
  );

  const layers = [];

  // Optional frame is placed over the artwork.
  if (await fileExists(framePath)) {
    layers.push({
      input: await exactCanvas(
        framePath,
        CONFIG.texture.cellWidth,
        CONFIG.texture.cellHeight,
      ),
      left: 0,
      top: 0,
      blend: "over",
    });
  }

  // Tape is last so it covers the poster and any decorative frame.
  const tapeOverlay = makeTapeOverlay(skewed, left, top, settings);

  if (tapeOverlay) {
    layers.push({
      input: tapeOverlay,
      left: 0,
      top: 0,
      blend: "over",
    });
  }

  return sharp(artworkLayer).composite(layers).png().toBuffer();
}

export default makeCell;