import sharp from "sharp";
import makeCell from "./makeCell.js";
import { CONFIG, TRANSPARENT } from "../config/config.js";
import { FILES } from "../locations.js";

async function prepareCell(cell, name) {
  const expectedWidth = CONFIG.texture.cellWidth;
  const expectedHeight = CONFIG.texture.cellHeight;

  const metadata = await sharp(cell).metadata();

  if (
    metadata.width !== expectedWidth ||
    metadata.height !== expectedHeight
  ) {
    console.warn(
      `[makeTexture] ${name} cell was ` +
        `${metadata.width}×${metadata.height}; ` +
        `normalizing to ${expectedWidth}×${expectedHeight}.`,
    );
  }

  return sharp(cell)
    .resize({
      width: expectedWidth,
      height: expectedHeight,
      fit: "contain",
      position: "centre",
      background: TRANSPARENT,
      kernel: sharp.kernel.lanczos3,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toBuffer();
}

async function makeTexture(input, output) {
  const cellWidth = CONFIG.texture.cellWidth;
  const cellHeight = CONFIG.texture.cellHeight;

  /*
   * The sheet contains two independent one-tile sprites:
   *
   *   0–127   = north
   *   128–255 = west
   */
  const sheetWidth = cellWidth * 2;
  const sheetHeight = cellHeight;

  const [northCell, westCell] = await Promise.all([
    makeCell(
      input,
      CONFIG.texture.north,
      FILES.northFrame,
    ),

    makeCell(
      input,
      CONFIG.texture.west,
      FILES.westFrame,
    ),
  ]);

  const [north, west] = await Promise.all([
    prepareCell(northCell, "north"),
    prepareCell(westCell, "west"),
  ]);

  await sharp({
    create: {
      width: sheetWidth,
      height: sheetHeight,
      channels: 4,
      background: TRANSPARENT,
    },
  })
    .composite([
      {
        input: north,
        left: 0,
        top: 0,
        blend: "over",
      },
      {
        input: west,
        left: cellWidth,
        top: 0,
        blend: "over",
      },
    ])
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toFile(output);
}

export default makeTexture;