import path from "path";
import sharp from "sharp";

async function createOneXCompanion(twoXOutput) {
  const twoXDirectory = path.dirname(twoXOutput);

  if (path.basename(twoXDirectory).toLowerCase() !== "2x") {
    throw new Error(
      `Expected the 2× output inside a "2x" folder: ${twoXOutput}`,
    );
  }

  const tilesDirectory = path.dirname(
    twoXDirectory,
  );

  const oneXOutput = path.join(
    tilesDirectory,
    path.basename(twoXOutput),
  );

  await sharp(twoXOutput)
    .resize({
      width: 128,
      height: 128,
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toFile(oneXOutput);

  return oneXOutput;
}

export default createOneXCompanion;