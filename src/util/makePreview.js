import sharp from "sharp";
import { fileExists } from "./helperFunctions.js";
import { FILES } from "../locations.js";
import { CONFIG } from "../config/config.js";

export async function makePreview(input, output) {
  if (!(await fileExists(FILES.paper))) {
    throw new Error("Missing templates/paper.png");
  }

  const paperMeta = await sharp(FILES.paper).metadata();

  if (!paperMeta.width || !paperMeta.height) {
    throw new Error("Unable to read templates/paper.png");
  }

  const ratio = Math.min(
    CONFIG.preview.maxSize / paperMeta.width,
    CONFIG.preview.maxSize / paperMeta.height,
    1,
  );

  const width = Math.max(1, Math.round(paperMeta.width * ratio));
  const height = Math.max(1, Math.round(paperMeta.height * ratio));

  const paper = await sharp(FILES.paper)
    .resize(width, height, { fit: "fill" })
    .ensureAlpha()
    .png()
    .toBuffer();

  const art = await sharp(input)
    .rotate()
    .resize(
      Math.max(1, Math.floor(width * CONFIG.preview.artworkScale)),
      Math.max(1, Math.floor(height * CONFIG.preview.artworkScale)),
      {
        fit: "inside",
        withoutEnlargement: false,
      },
    )
    .ensureAlpha()
    .png()
    .toBuffer();

  await sharp(paper)
    .composite([
      {
        input: art,
        gravity: "centre",
        blend: CONFIG.preview.blend,
      },
    ])
    .png({
      compressionLevel: 9,
      adaptiveFiltering: true,
      palette: true,
      quality: 85,
      colours: 256,
      effort: 10,
    })
    .toFile(output);
}