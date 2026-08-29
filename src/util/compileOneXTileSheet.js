import sharp from "sharp";

export async function compileOneXTileSheet(
  inputPaths,
  outputPath,
  pairsPerRow = 4,
) {
  if (!Array.isArray(inputPaths) || inputPaths.length === 0) {
    throw new Error(
      "compileOneXTileSheet requires at least one input texture.",
    );
  }

  if (!Number.isInteger(pairsPerRow) || pairsPerRow < 1) {
    throw new Error(
      "pairsPerRow must be a positive integer.",
    );
  }

  /*
   * Each input contains:
   *
   * ┌────────┬────────┐
   * │ North  │ West   │
   * │ 64×128 │ 64×128 │
   * └────────┴────────┘
   *
   * Complete input size: 128×128
   */
  const pairWidth = 128;
  const pairHeight = 128;

  const rowCount = Math.ceil(
    inputPaths.length / pairsPerRow,
  );

  const outputWidth =
    pairWidth * pairsPerRow;

  const outputHeight =
    pairHeight * rowCount;

  const layers = await Promise.all(
    inputPaths.map(async (inputPath, index) => {
      const image = sharp(inputPath);
      const metadata = await image.metadata();

      if (
        metadata.width !== pairWidth ||
        metadata.height !== pairHeight
      ) {
        throw new Error(
          `Expected a 128×128 1× texture, but ` +
            `${inputPath} is ` +
            `${metadata.width}×${metadata.height}.`,
        );
      }

      const row = Math.floor(
        index / pairsPerRow,
      );

      const column =
        index % pairsPerRow;

      return {
        input: await image
          .ensureAlpha()
          .png()
          .toBuffer(),

        left: column * pairWidth,
        top: row * pairHeight,
        blend: "over",
      };
    }),
  );

  await sharp({
    create: {
      width: outputWidth,
      height: outputHeight,
      channels: 4,
      background: {
        r: 0,
        g: 0,
        b: 0,
        alpha: 0,
      },
    },
  })
    .composite(layers)
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toFile(outputPath);

  /*
   * Return tile indices in the same order as inputPaths.
   */
  const tileColumns = pairsPerRow * 2;

  const posters = inputPaths.map(
    (inputPath, index) => {
      const row = Math.floor(
        index / pairsPerRow,
      );

      const pairColumn =
        index % pairsPerRow;

      const northTileIndex =
        row * tileColumns +
        pairColumn * 2;

      return {
        inputPath,
        northTileIndex,
        westTileIndex:
          northTileIndex + 1,
      };
    },
  );

  return {
    outputPath,
    width: outputWidth,
    height: outputHeight,
    posterCount: inputPaths.length,
    tileColumns,
    posters,
  };
}