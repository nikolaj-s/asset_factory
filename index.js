import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

import { CONFIG, TRANSPARENT } from "./src/config/config.js";
import { fileExists, createFolders, outputName, getImages } from "./src/util/helperFunctions.js";
import { DIRS, FILES, ROOT } from "./src/locations.js";

import { makeIcon } from "./src/util/makeIcon.js";
import processPoster from "./src/processPoster.js";
import writePosterFiles from "./src/util/writePosterFiles.js";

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

  for (const image of images) {

    try {

      await processPoster(image);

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

  if (failures > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
