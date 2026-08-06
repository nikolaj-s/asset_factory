import sharp from "sharp";
import makeCell from "./makeCell.js";
import { CONFIG, TRANSPARENT } from "../config/config.js";
import { FILES } from "../locations.js";

async function makeTexture(input, output) {
  const [north, west] = await Promise.all([
    makeCell(input, CONFIG.texture.north, FILES.northFrame),
    makeCell(input, CONFIG.texture.west, FILES.westFrame),
  ]);

  await sharp({
    create: {
      width: CONFIG.texture.width,
      height: CONFIG.texture.height,
      channels: 4,
      background: TRANSPARENT,
    },
  })
    .composite([
      { input: north, left: 0, top: 0 },
      { input: west, left: CONFIG.texture.cellWidth, top: 0 },
    ])
    .png()
    .toFile(output);
}

export default makeTexture;