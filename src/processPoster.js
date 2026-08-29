import path from "node:path";
import { DIRS } from "./locations.js";
import { makeIcon } from "./util/makeIcon.js";
import { makePreview } from "./util/makePreview.js";
import makeTexture from "./util/makeTexture.js";
import createOneXCompanion from "./util/createOneXCompanion.js";

const COLLECTION_NAME = process.argv[2] || "posters";

async function processPoster(image) {
  const iconOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    `Item_${COLLECTION_NAME}_icons`,
    `${image.name}_icon.png`,
  );

  const previewOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    `${COLLECTION_NAME}_previews`,
    `${image.name}_preview.png`,
  );

  const textureOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    "Tiles/2x",
    `${image.name}_texture.png`,
  );

  console.log(textureOutput)

  await makeIcon(image.input, iconOutput);
  await makePreview(image.input, previewOutput);
  await makeTexture(image.input, textureOutput);

  await createOneXCompanion(textureOutput);

  console.log(`✓ ${image.fileName}`);

  return textureOutput;
}

export default processPoster;