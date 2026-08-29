async function constrainToOneCell(transformed, textureConfig) {
  const renderScale = textureConfig.renderScale ?? 1;

  const maxWidth =
    Math.min(
      textureConfig.transformedMaxWidth,
      textureConfig.cellWidth -
        (textureConfig.cellPaddingX ?? 0) * 2,
    ) * renderScale;

  const maxHeight =
    Math.min(
      textureConfig.transformedMaxHeight,
      textureConfig.cellHeight -
        (textureConfig.cellPaddingY ?? 0) * 2,
    ) * renderScale;

  const metadata = await sharp(transformed).metadata();

  if (!metadata.width || !metadata.height) {
    throw new Error("Could not determine transformed poster dimensions.");
  }

  const scale = Math.min(
    1,
    maxWidth / metadata.width,
    maxHeight / metadata.height,
  );

  if (scale >= 1) {
    return {
      buffer: transformed,
      width: metadata.width,
      height: metadata.height,
    };
  }

  const width = Math.max(1, Math.floor(metadata.width * scale));
  const height = Math.max(1, Math.floor(metadata.height * scale));

  const buffer = await sharp(transformed)
    .resize(width, height, {
      fit: "fill",
      kernel: sharp.kernel.lanczos3,
    })
    .ensureAlpha()
    .png()
    .toBuffer();

  return {
    buffer,
    width,
    height,
  };
}