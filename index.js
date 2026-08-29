import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { CONFIG, TRANSPARENT } from "./src/config/config.js";
import { fileExists, createFolders, outputName, getImages } from "./src/util/helperFunctions.js";
import { DIRS, FILES, ROOT } from "./src/locations.js";

import { makeIcon } from "./src/util/makeIcon.js";
import processPoster from "./src/processPoster.js";
import writePosterFiles from "./src/util/writePosterFiles.js";
import { compileOneXTileSheet } from "./src/util/compileOneXTileSheet.js";
import { compileTwoXTileSheet } from "./src/util/compileTwoXTileSheet.js";

let IMAGE_COUNTER = 0;

const COLLECTION_NAME = process.argv[2];

async function main() {
  
  if (!COLLECTION_NAME || COLLECTION_NAME < 2) return console.error("Invalid or missing collection name!");

  await createFolders();

  const images = await getImages();

  if (images.length === 0) {
    console.log(`No images found in ${DIRS.src}`);
    return;
  }

  console.log(`Processing ${images.length} poster(s)...`);

  let failures = 0;

  const oneXPosters = [];

  const twoXPosters = [];

  for (const image of images) {

    try {

      let poster = await processPoster(image);

      oneXPosters.push(poster.replace('\\2x', ''))

      twoXPosters.push(poster);

      IMAGE_COUNTER++;
    } catch (error) {

      failures += 1;

      console.error(`\n✗ ${image.fileName}`);

      console.error(error instanceof Error ? error.stack : error);

    }
  }

  if (IMAGE_COUNTER > 0) {
    writePosterFiles(IMAGE_COUNTER);
  }

  console.log(
    `\nComplete: ${images.length - failures} succeeded, ${failures} failed.`,
  );

  await compileOneXTileSheet(oneXPosters, path.join(DIRS.results, COLLECTION_NAME, 'Tiles/', `${COLLECTION_NAME}_texture.png`));

  await compileTwoXTileSheet(twoXPosters, path.join(DIRS.results, COLLECTION_NAME, 'Tiles/2x/', `${COLLECTION_NAME}_texture.png`))

  for (let i = 0; i < oneXPosters.length; i++) {

    fs.rm(oneXPosters[i])

    fs.rm(twoXPosters[i])

  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
