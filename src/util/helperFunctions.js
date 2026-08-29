import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { DIRS , FILES, ROOT} from "../locations.js";
import { CONFIG, TRANSPARENT } from "../config/config.js";

const COLLECTION_NAME = process.argv[2];

const EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".tif",
  ".tiff",
  ".avif",
]);

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function createFolders() {
  await Promise.all([
    fs.mkdir(DIRS.src, { recursive: true }),
    fs.mkdir(DIRS.templates, { recursive: true }),
    fs.mkdir(path.join(DIRS.results, COLLECTION_NAME, `Item_${COLLECTION_NAME}_icons`), { recursive: true }),
    fs.mkdir(path.join(DIRS.results, COLLECTION_NAME, `${COLLECTION_NAME}_previews`), { recursive: true }),
    fs.mkdir(path.join(DIRS.results, COLLECTION_NAME, "Tiles/2x"), { recursive: true }),
  ]);
}

function outputName(fileName, key) {

  const id = (key + 1).toString().padStart(2, "0");

  return `${COLLECTION_NAME}_poster_${id}`;
}

async function getImages() {
  const entries = await fs.readdir(DIRS.src, { withFileTypes: true });

  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
    )
    .map((entry, key) => ({
      fileName: entry.name,
      input: path.join(DIRS.src, entry.name),
      name: outputName(entry.name, key),
    }));
}


function getOrientedDimensions(metadata) {
  let width = metadata.width;
  let height = metadata.height;

  if (!width || !height) {
    throw new Error("Unable to read source artwork dimensions.");
  }

  // EXIF orientations 5-8 rotate the visible image by 90 degrees.
  if ([5, 6, 7, 8].includes(metadata.orientation)) {
    [width, height] = [height, width];
  }

  return { width, height };
}

/**
 * Pads an image to an exact canvas without allowing the overlay to exceed it.
 */
async function positionByExtending(input, canvasWidth, canvasHeight, left, top) {
  const safeLeft = Math.max(0, Math.min(Math.round(left), canvasWidth - 1));
  const safeTop = Math.max(0, Math.min(Math.round(top), canvasHeight - 1));

  const availableWidth = Math.max(1, canvasWidth - safeLeft);
  const availableHeight = Math.max(1, canvasHeight - safeTop);

  const fitted = await sharp(input)
    .resize(availableWidth, availableHeight, {
      fit: "inside",
      withoutEnlargement: true,
    })
    .ensureAlpha()
    .png()
    .toBuffer();

  const meta = await sharp(fitted).metadata();

  if (!meta.width || !meta.height) {
    throw new Error("Unable to read transformed artwork dimensions.");
  }

  const right = canvasWidth - safeLeft - meta.width;
  const bottom = canvasHeight - safeTop - meta.height;

  if (right < 0 || bottom < 0) {
    throw new Error(
      `Artwork overflow: ${meta.width}x${meta.height} at ${safeLeft},${safeTop} ` +
        `inside ${canvasWidth}x${canvasHeight}`,
    );
  }

  return sharp(fitted)
    .extend({
      top: safeTop,
      left: safeLeft,
      right,
      bottom,
      background: TRANSPARENT,
    })
    .png()
    .toBuffer();
}

/**
 * Returns a PNG buffer with exact dimensions.
 * The input is resized with "contain", then placed on a transparent canvas.
 */
async function exactCanvas(input, width, height) {
  return sharp(input)
    .resize(width, height, {
      fit: "contain",
      position: "centre",
      background: TRANSPARENT,
    })
    .ensureAlpha()
    .png()
    .toBuffer();
}

/**
 * Finds the largest flat rectangle that:
 * - preserves the source aspect ratio;
 * - stays within 100x100 before skewing;
 * - stays within 130px high after the 0.53 vertical shear.
 *
 * Examples:
 * - 9:16 portrait  -> 56x100 -> 56x130 transformed
 * - 16:9 landscape -> 100x56 -> 100x109 transformed
 */
async function getFlatTextureSize(input) {
  const metadata = await sharp(input).metadata();
  const source = getOrientedDimensions(metadata);
  const texture = CONFIG.texture;
  const shear = Math.abs(texture.shear);

  const scale = Math.min(
    texture.flatMaxWidth / source.width,
    texture.flatMaxHeight / source.height,
    texture.transformedMaxHeight /
      (source.height + shear * source.width),
  );

  return {
    width: Math.max(1, Math.floor(source.width * scale)),
    height: Math.max(1, Math.floor(source.height * scale)),
  };
}



async function makeSkewedArt(input, settings) {
  const logicalFlatSize = await getFlatTextureSize(input);

  const renderScale = Math.max(
    1,
    Number(CONFIG.texture.renderScale) || 1,
  );

  const renderWidth = Math.max(
    1,
    Math.round(logicalFlatSize.width * renderScale),
  );

  const renderHeight = Math.max(
    1,
    Math.round(logicalFlatSize.height * renderScale),
  );

  /*
   * Resize directly from the original source to the oversampled working
   * dimensions. Do not create the 56x100 version first and enlarge it.
   */
  console.log(input)
  const flat = await sharp(input)
    .rotate()
    .resize({
      width: renderWidth,
      height: renderHeight,
      fit: "fill",
      position: "centre",
      kernel: sharp.kernel.lanczos3,
      withoutEnlargement: false,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toBuffer();

  /*
   * Keep the affine matrix unchanged. Because the input is 4x larger,
   * the transformed result will also be approximately 4x larger.
   */
  const transformed = await sharp(flat)
    .affine(settings.matrix, {
      background: TRANSPARENT,
      interpolator: sharp.interpolators.nohalo,
    })
    .trim({
      background: TRANSPARENT,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toBuffer({
      resolveWithObject: true,
    });

  return {
    buffer: transformed.data,

    // High-resolution working dimensions.
    width: transformed.info.width,
    height: transformed.info.height,

    // Logical final dimensions before oversampling.
    flatWidth: logicalFlatSize.width,
    flatHeight: logicalFlatSize.height,

    renderWidth,
    renderHeight,
    renderScale,
  };
}

function moveToward(point, target, distance) {
  const dx = target.x - point.x;
  const dy = target.y - point.y;
  const length = Math.hypot(dx, dy);

  if (length === 0) {
    return { ...point };
  }

  return {
    x: point.x + (dx / length) * distance,
    y: point.y + (dy / length) * distance,
  };
}

/**
 * Calculates the visible corner positions after the vertical shear and trim.
 */
function getPosterCorners(skewed, left, top, settings) {
  const verticalShear = settings.matrix[1][0];
  const right = left + skewed.width - 1;
  const rise = Math.max(0, skewed.height - skewed.flatHeight);

  if (verticalShear < 0) {
    return {
      topLeft: { x: left, y: top + rise },
      topRight: { x: right, y: top },
      bottomLeft: {
        x: left,
        y: top + rise + skewed.flatHeight - 1,
      },
      bottomRight: {
        x: right,
        y: top + skewed.flatHeight - 1,
      },
    };
  }

  return {
    topLeft: { x: left, y: top },
    topRight: { x: right, y: top + rise },
    bottomLeft: {
      x: left,
      y: top + skewed.flatHeight - 1,
    },
    bottomRight: {
      x: right,
      y: top + rise + skewed.flatHeight - 1,
    },
  };
}

export {
    fileExists, 
    createFolders, 
    outputName, getImages, 
    getOrientedDimensions, exactCanvas,
    getFlatTextureSize, makeSkewedArt,
    moveToward, getPosterCorners,
    positionByExtending
}