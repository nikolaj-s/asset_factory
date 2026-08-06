import path from "node:path";
import { DIRS } from "./locations.js";
import { makeIcon } from "./util/makeIcon.js";
import { makePreview } from "./util/makePreview.js";
import makeTexture from "./util/makeTexture.js";


async function processPoster(image) {
  const iconOutput = path.join(
    DIRS.results,
    "icons",
    `Item_${image.name}.png`,
  );

  const previewOutput = path.join(
    DIRS.results,
    "previews",
    `${image.name}_preview.png`,
  );

  const textureOutput = path.join(
    DIRS.results,
    "textures",
    `${image.name}_texture.png`,
  );

  await makeIcon(image.input, iconOutput);
  await makePreview(image.input, previewOutput);
  await makeTexture(image.input, textureOutput);

  console.log(`✓ ${image.fileName}`);
}

export default processPoster;