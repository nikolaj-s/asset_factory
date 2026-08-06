import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();

const DIRS = {
  src: path.join(ROOT, "src"),
  results: path.join(ROOT, "results"),
  templates: path.join(ROOT, "templates"),
};

const FILES = {
  paper: path.join(DIRS.templates, "paper.png"),
  northFrame: path.join(DIRS.templates, "frame_north.png"),
  westFrame: path.join(DIRS.templates, "frame_west.png"),
  iconFrame: path.join(DIRS.templates, "frame_icon.png"),
};

let IMAGE_COUNTER = 0;

let FILE_NAME = process.argv[2] || "DEFAULT";

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

const CONFIG = {
  icon: {
    size: 64,
    padding: 0,
    fit: "cover",
    position: "centre",
  },

  preview: {
    maxSize: 640,
    artworkScale: 0.84,
    blend: "multiply", // Change to "over" for no paper texture blending.
  },

  texture: {
    width: 256,
    height: 256,

    // Final sheet layout:
    // north = left 128x256 cell
    // west  = right 128x256 cell
    cellWidth: 128,
    cellHeight: 256,

    // The uploaded reference is effectively a vertical shear:
    // portrait flat size 56x100 -> transformed size 56x130.
    // These limits also allow landscape and square posters while preserving
    // their original aspect ratio.
    flatMaxWidth: 100,
    flatMaxHeight: 100,
    transformedMaxHeight: 130,
    shear: 0.53,

    // Procedural masking tape drawn over the transformed poster.
    // Disable this or change the dimensions/opacity to suit your tile style.
    tape: {
      enabled: true,
      width: 18,
      height: 6,
      cornerInset: 2,
      colour: "#d8c793",
      highlightColour: "#fff0bd",
      opacity: 0.86,
      shadowOpacity: 0.22,
      leftAngleOffset: 42,
      rightAngleOffset: -42,
    },

    north: {
      matrix: [
        [1, 0],
        [-0.53, 1],
      ],

      // Reference position inside the left 128x256 cell.
      // A 56px-wide portrait lands at x=23 and finishes at y=148.
      centerX: 51,
      bottom: 149, // Exclusive bottom edge.
    },

    west: {
      matrix: [
        [1, 0],
        [0.53, 1],
      ],

      // Reference position inside the right 128x256 cell.
      // A 56px-wide portrait lands at local x=51 / sheet x=179.
      centerX: 79,
      bottom: 149, // Exclusive bottom edge.
    },
  },
};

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
    fs.mkdir(path.join(DIRS.results, "icons"), { recursive: true }),
    fs.mkdir(path.join(DIRS.results, "previews"), { recursive: true }),
    fs.mkdir(path.join(DIRS.results, "textures"), { recursive: true }),
  ]);
}

function outputName(fileName) {
  return path
    .parse(fileName)
    .name
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^a-zA-Z0-9_-]/g, "")
    .toLowerCase();
}

async function getImages() {
  const entries = await fs.readdir(DIRS.src, { withFileTypes: true });

  return entries
    .filter(
      (entry) =>
        entry.isFile() &&
        EXTENSIONS.has(path.extname(entry.name).toLowerCase()),
    )
    .map((entry) => ({
      fileName: entry.name,
      input: path.join(DIRS.src, entry.name),
      name: outputName(entry.name),
    }));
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

async function makeIcon(input, output) {
  const size = CONFIG.icon.size;
  const inner = size - CONFIG.icon.padding * 2;

  const art = await sharp(input)
    .rotate()
    .resize(inner, inner, {
      fit: CONFIG.icon.fit,
      position: CONFIG.icon.position,
      background: TRANSPARENT,
    })
    .ensureAlpha()
    .png()
    .toBuffer();

  const layers = [{ input: art, gravity: "centre" }];

  if (await fileExists(FILES.iconFrame)) {
    layers.push({
      input: await exactCanvas(FILES.iconFrame, size, size),
      left: 0,
      top: 0,
    });
  }

  await sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: TRANSPARENT,
    },
  })
    .composite(layers)
    .png()
    .toFile(output);
}

async function makePreview(input, output) {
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
    .png()
    .toFile(output);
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
  const flatSize = await getFlatTextureSize(input);

  const flat = await sharp(input)
    .rotate()
    .resize(flatSize.width, flatSize.height, {
      fit: "fill",
      position: "centre",
    })
    .ensureAlpha()
    .png()
    .toBuffer();

  const transformed = await sharp(flat)
    .affine(settings.matrix, {
      background: TRANSPARENT,
      interpolator: sharp.interpolators.nohalo,
    })
    .trim({ background: TRANSPARENT })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });

  return {
    buffer: transformed.data,
    width: transformed.info.width,
    height: transformed.info.height,
    flatWidth: flatSize.width,
    flatHeight: flatSize.height,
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

function tapeStripSvg({
  x,
  y,
  angle,
  width,
  height,
  colour,
  highlightColour,
  opacity,
  shadowOpacity,
}) {
  const halfWidth = width / 2;
  const halfHeight = height / 2;

  // Slightly uneven points imitate torn masking-tape ends.
  const points = [
    `${-halfWidth},${-halfHeight + 0.7}`,
    `${halfWidth - 1},${-halfHeight}`,
    `${halfWidth},${halfHeight - 0.8}`,
    `${-halfWidth + 1},${halfHeight}`,
  ].join(" ");

  return `
    <g>
      <g
        transform="translate(${x + 1} ${y + 1}) rotate(${angle})"
        opacity="${shadowOpacity}"
      >
        <polygon points="${points}" fill="#000000" />
      </g>

      <g
        transform="translate(${x} ${y}) rotate(${angle})"
        opacity="${opacity}"
      >
        <polygon
          points="${points}"
          fill="${colour}"
          stroke="${highlightColour}"
          stroke-width="0.45"
          stroke-opacity="0.35"
        />

        <path
          d="M ${-halfWidth + 2} ${-halfHeight + 1.5}
             L ${halfWidth - 2} ${-halfHeight + 1}"
          fill="none"
          stroke="${highlightColour}"
          stroke-width="0.65"
          stroke-opacity="0.35"
        />

        <path
          d="M ${-halfWidth + 3} ${halfHeight - 1}
             L ${halfWidth - 3} ${halfHeight - 1.4}"
          fill="none"
          stroke="#9d8a5f"
          stroke-width="0.5"
          stroke-opacity="0.25"
        />
      </g>
    </g>
  `;
}

function makeTapeOverlay(skewed, left, top, settings) {
  const tape = CONFIG.texture.tape;

  if (!tape?.enabled) {
    return null;
  }

  const corners = getPosterCorners(skewed, left, top, settings);

  const centre = {
    x:
      (corners.topLeft.x +
        corners.topRight.x +
        corners.bottomLeft.x +
        corners.bottomRight.x) /
      4,
    y:
      (corners.topLeft.y +
        corners.topRight.y +
        corners.bottomLeft.y +
        corners.bottomRight.y) /
      4,
  };

  const leftPosition = moveToward(
    corners.topLeft,
    centre,
    tape.cornerInset,
  );

  const rightPosition = moveToward(
    corners.topRight,
    centre,
    tape.cornerInset,
  );

  const topEdgeAngle =
    Math.atan2(
      corners.topRight.y - corners.topLeft.y,
      corners.topRight.x - corners.topLeft.x,
    ) *
    (180 / Math.PI);

  const common = {
    width: tape.width,
    height: tape.height,
    colour: tape.colour,
    highlightColour: tape.highlightColour,
    opacity: tape.opacity,
    shadowOpacity: tape.shadowOpacity,
  };

  const svg = `
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="${CONFIG.texture.cellWidth}"
      height="${CONFIG.texture.cellHeight}"
      viewBox="0 0 ${CONFIG.texture.cellWidth} ${CONFIG.texture.cellHeight}"
    >
      ${tapeStripSvg({
        ...common,
        x: leftPosition.x,
        y: leftPosition.y,
        angle: topEdgeAngle + tape.leftAngleOffset,
      })}

      ${tapeStripSvg({
        ...common,
        x: rightPosition.x,
        y: rightPosition.y,
        angle: topEdgeAngle + tape.rightAngleOffset,
      })}
    </svg>
  `;

  return Buffer.from(svg);
}

async function makeCell(input, settings, framePath) {
  const skewed = await makeSkewedArt(input, settings);

  // Anchor both views around the same sprite baseline as the reference.
  const left = Math.round(settings.centerX - skewed.width / 2);
  const top = settings.bottom - skewed.height;

  if (left < 0 || top < 0) {
    throw new Error(
      `Transformed poster does not fit its texture cell: ` +
        `${skewed.width}x${skewed.height} at ${left},${top}`,
    );
  }

  const artworkLayer = await positionByExtending(
    skewed.buffer,
    CONFIG.texture.cellWidth,
    CONFIG.texture.cellHeight,
    left,
    top,
  );

  const layers = [];

  // Optional frame is placed over the artwork.
  if (await fileExists(framePath)) {
    layers.push({
      input: await exactCanvas(
        framePath,
        CONFIG.texture.cellWidth,
        CONFIG.texture.cellHeight,
      ),
      left: 0,
      top: 0,
      blend: "over",
    });
  }

  // Tape is last so it covers the poster and any decorative frame.
  const tapeOverlay = makeTapeOverlay(skewed, left, top, settings);

  if (tapeOverlay) {
    layers.push({
      input: tapeOverlay,
      left: 0,
      top: 0,
      blend: "over",
    });
  }

  return sharp(artworkLayer).composite(layers).png().toBuffer();
}

async function makeTexture(input, output) {
  const [north, west] = await Promise.all([
    makeCell(input, CONFIG.texture.north, FILES.northFrame),
    makeCell(input, CONFIG.texture.west, FILES.westFrame),
  ]);

  await sharp({
    create: {
      width: CONFIG.texture.width,
      height: CONFIG.texture.height,
      channels: 4,
      background: TRANSPARENT,
    },
  })
    .composite([
      { input: north, left: 0, top: 0 },
      { input: west, left: CONFIG.texture.cellWidth, top: 0 },
    ])
    .png()
    .toFile(output);
}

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

async function main() {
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
