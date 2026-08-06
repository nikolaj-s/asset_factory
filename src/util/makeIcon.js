import sharp from "sharp";
import { FILES } from "../locations.js";
import { exactCanvas, fileExists } from "./helperFunctions.js";
import { CONFIG, TRANSPARENT} from "../config/config.js";

export async function makeIcon(input, output) {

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

  if (await fileExists(FILES.iconFrame) && process.argv[3]?.toLowerCase() === 'nsfw') {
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