import path from "node:path";
import { DIRS } from "./locations.js";
import { makeIcon } from "./util/makeIcon.js";
import { makePreview } from "./util/makePreview.js";
import makeTexture from "./util/makeTexture.js";

const COLLECTION_NAME = process.argv[2] || "posters";

async function processPoster(image) {
  const iconOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    "icons",
    `Item_${image.name}.png`,
  );

  const previewOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    "previews",
    `${image.name}_preview.png`,
  );

  const textureOutput = path.join(
    DIRS.results,
    COLLECTION_NAME,
    "textures",
    `${image.name}_texture.png`,
  );

  console.log(textureOutput)

  await makeIcon(image.input, iconOutput);
  await makePreview(image.input, previewOutput);
  await makeTexture(image.input, textureOutput);

  console.log(`✓ ${image.fileName}`);
}

export default processPoster;