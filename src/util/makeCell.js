import sharp from "sharp";

import {
  exactCanvas,
  fileExists,
  makeSkewedArt,
  positionByExtending,
} from "./helperFunctions.js";

import makeThumbtackOverlay from "./thumbtackOverlay.js";

import { CONFIG } from "../config/config.js";

function clamp(value, minimum, maximum) {
  return Math.min(
    Math.max(value, minimum),
    maximum,
  );
}

async function makeCell(
  input,
  settings,
  framePath,
) {
  let skewed = await makeSkewedArt(
    input,
    settings,
  );

  const textureConfig = CONFIG.texture;

  /*
   * Use the flat dimensions because the affine transformation changes
   * the final bounding-box dimensions.
   */
  const flatWidth =
    Number(skewed.flatWidth) || 0;

  const flatHeight =
    Number(skewed.flatHeight) || 0;

  const isPortrait =
    flatHeight > flatWidth;

  const artworkConfig = isPortrait
  ? textureConfig.portrait ?? {}
  : textureConfig.landscape ?? {};

  const renderScale = Math.max(
    1,
    Number(skewed.renderScale) ||
      Number(textureConfig.renderScale) ||
      1,
  );

  const renderCellWidth = Math.round(
    textureConfig.cellWidth * renderScale,
  );

  const renderCellHeight = Math.round(
    textureConfig.cellHeight * renderScale,
  );

  /*
   * Portrait posters can use a lower baseline, allowing them to occupy
   * more of the cell vertically.
   */
  const logicalBottom =
    artworkConfig.bottom ??
    settings.bottom;

  const renderBottom = Math.round(
    logicalBottom * renderScale,
  );

  const paddingX = Math.max(
    0,
    Math.round(
      (textureConfig.cellPaddingX ?? 0) *
        renderScale,
    ),
  );

  const paddingY = Math.max(
    0,
    Math.round(
      (textureConfig.cellPaddingY ?? 0) *
        renderScale,
    ),
  );

  const cellAvailableWidth = Math.max(
    1,
    renderCellWidth - paddingX * 2,
  );

  const cellAvailableHeight = Math.max(
    1,
    renderCellHeight - paddingY * 2,
  );

  /*
   * Artwork grows upward from its baseline.
   */
  const baselineAvailableHeight = Math.max(
    1,
    renderBottom - paddingY,
  );

  /*
   * Portrait values take priority when provided.
   */
  const configuredMaximumWidth = Math.round(
    (
      artworkConfig.transformedMaxWidth ??
      textureConfig.transformedMaxWidth ??
      textureConfig.cellWidth
    ) * renderScale,
  );

  const configuredMaximumHeight = Math.round(
    (
      artworkConfig.transformedMaxHeight ??
      textureConfig.transformedMaxHeight ??
      textureConfig.cellHeight
    ) * renderScale,
  );

  const maximumArtworkWidth = Math.max(
    1,
    Math.min(
      configuredMaximumWidth,
      cellAvailableWidth,
    ),
  );

  const maximumArtworkHeight = Math.max(
    1,
    Math.min(
      configuredMaximumHeight,
      cellAvailableHeight,
      baselineAvailableHeight,
    ),
  );

  /*
   * Scale the complete transformed image until one dimension reaches
   * its limit. This preserves the full image without cropping or
   * changing its aspect ratio.
   */
  const fitScale = Math.min(
    maximumArtworkWidth / skewed.width,
    maximumArtworkHeight / skewed.height,
  );

  const artworkScale = Math.min(
    1,
    fitScale,
  );

  if (
    Number.isFinite(artworkScale) &&
    artworkScale > 0 &&
    Math.abs(artworkScale - 1) > 0.001
  ) {
    const resizedWidth = Math.max(
      1,
      Math.round(
        skewed.width * artworkScale,
      ),
    );

    const resizedHeight = Math.max(
      1,
      Math.round(
        skewed.height * artworkScale,
      ),
    );

    const resized = await sharp(
      skewed.buffer,
    )
      .resize({
        width: resizedWidth,
        height: resizedHeight,
        fit: "fill",
        kernel: sharp.kernel.lanczos3,
      })
      .ensureAlpha()
      .png({
        compressionLevel: 9,
        palette: false,
      })
      .toBuffer({
        resolveWithObject: true,
      });

    skewed = {
      ...skewed,
      buffer: resized.data,
      width: resized.info.width,
      height: resized.info.height,
    };
  }

  /*
   * Center the poster horizontally and anchor its bottom to the
   * selected portrait or standard baseline.
   */
  const logicalCenterX =
  settings.centerX ??
  textureConfig.cellWidth / 2;

  const renderCenterX = Math.round(
    logicalCenterX * renderScale,
  );

  const desiredLeft = Math.round(
    renderCenterX - skewed.width / 2,
  );

  const desiredTop = Math.round(
    renderBottom - skewed.height,
  );

  const minimumLeft = paddingX;
  const minimumTop = paddingY;

  const maximumLeft = Math.max(
    minimumLeft,
    renderCellWidth -
      paddingX -
      skewed.width,
  );

  const maximumTop = Math.max(
    minimumTop,
    renderCellHeight -
      paddingY -
      skewed.height,
  );

  const renderLeft = clamp(
    desiredLeft,
    minimumLeft,
    maximumLeft,
  );

  const renderTop = clamp(
    desiredTop,
    minimumTop,
    maximumTop,
  );

  const artworkLayer =
    await positionByExtending(
      skewed.buffer,
      renderCellWidth,
      renderCellHeight,
      renderLeft,
      renderTop,
    );

  const highResolutionLayers = [];

  if (
    framePath &&
    (await fileExists(framePath))
  ) {
    const frame = await exactCanvas(
      framePath,
      renderCellWidth,
      renderCellHeight,
    );

    highResolutionLayers.push({
      input: frame,
      left: 0,
      top: 0,
      blend: "over",
    });
  }

  const highResolutionCell =
    await sharp(artworkLayer)
      .composite(highResolutionLayers)
      .ensureAlpha()
      .png({
        compressionLevel: 9,
        palette: false,
      })
      .toBuffer();

  const outputSettings =
    textureConfig.output ?? {};

  /*
   * Downsample the completed high-resolution cell once.
   */
  let finalCell = await sharp(
    highResolutionCell,
  )
    .resize({
      width: textureConfig.cellWidth,
      height: textureConfig.cellHeight,
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .modulate({
      brightness:
        outputSettings.brightness ?? 1.02,

      saturation:
        outputSettings.saturation ?? 1.06,
    })
    .sharpen({
      sigma:
        outputSettings.sharpenSigma ?? 0.55,

      m1:
        outputSettings.sharpenM1 ?? 0.7,

      m2:
        outputSettings.sharpenM2 ?? 1.2,
    })
    .ensureAlpha()
    .png({
      compressionLevel: 9,
      palette: false,
    })
    .toBuffer();

  /*
   * Convert the artwork bounds into final-resolution coordinates for
   * the thumbtacks.
   */
  const logicalWidth = Math.max(
    1,
    Math.round(
      skewed.width / renderScale,
    ),
  );

  const logicalHeight = Math.max(
    1,
    Math.round(
      skewed.height / renderScale,
    ),
  );

  const logicalLeft = Math.round(
    renderLeft / renderScale,
  );

  const logicalTop = Math.round(
    renderTop / renderScale,
  );

  const thumbtackOverlay =
    await makeThumbtackOverlay(
      {
        width: logicalWidth,
        height: logicalHeight,
      },
      logicalLeft,
      logicalTop,
      settings,
    );

  if (thumbtackOverlay) {
    finalCell = await sharp(finalCell)
      .composite([
        {
          input: thumbtackOverlay,
          left: 0,
          top: 0,
          blend: "over",
        },
      ])
      .ensureAlpha()
      .png({
        compressionLevel: 9,
        palette: false,
      })
      .toBuffer();
  }

  return finalCell;
}

export default makeCell;