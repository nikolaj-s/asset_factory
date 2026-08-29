import fs from "node:fs/promises";
import path from "node:path";
import { DIRS } from "../locations.js";

const RARITIES = [
  "common",
  "uncommon",
  "rare",
  "legendary",
];

function getRandomRarity() {
  return RARITIES[Math.floor(Math.random() * RARITIES.length)];
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const COLLECTION_NAME = process.argv[2];

export default async function writePosterFiles(count) {
  const collection = process.argv[2] || "posters";

  const collectionLower = collection.toLowerCase();
  const collectionDirectory = path.join(
    DIRS.results,
    collection,
  );

  await fs.mkdir(collectionDirectory, {
    recursive: true,
  });

  const itemsOutput = path.join(
    collectionDirectory,
    `${collection}_Items.txt`,
  );

  const registryOutput = path.join(
    collectionDirectory,
    `${collection}_poster_registry.lua`,
  );

  const itemBlocks = [];
  const registryBlocks = [];

  let spriteCounter = 0;

  for (let index = 0; index < count; index += 1) {

    const id = String(index + 1).padStart(2, "0");
    const rarity = getRandomRarity();
    const rarityDisplayName = capitalize(rarity);

    const itemName = `${collection}Poster${id}`;
    const displayName =
      `${collection.replaceAll("_", " ").replace(/(^\w|\s\w)/g, m => m.toUpperCase())} Poster ${id} (${rarityDisplayName})`;

    const assetName =
      `${collectionLower}_poster_${id}`;

    itemBlocks.push(`    item ${itemName}
        {
            ItemType = base:normal,
            DisplayName = ${displayName},
            Icon = ${collection}_icons/${assetName}_icon,
            Weight = 0.1,
            DisplayCategory = Literature,
            WorldStaticModel = Base.Newspaper_Ground,
        }`);

        registryBlocks.push(`THEPosterMod.Posters["THEPosterMod.${itemName}"] = {
        displayName = "${displayName}",
        westSprite = "${process.argv[2]}_texture_${spriteCounter}",
        northSprite = "${process.argv[2]}_texture_${spriteCounter + 1}",
        previewTexture = "media/textures/${collection}_previews/${assetName}_preview.png",
        rarity = "${rarity}",
        requiresWall = true,
        previewEffects = THEPosterMod.PreviewEffectPresets.exciting,
    }`);

    spriteCounter+=2;
  }

  const itemsContents = `module THEPosterMod
{
${itemBlocks.join("\n\n")}
}
`;

  const registryContents = `require "THEPosterRegistry"\n\n${registryBlocks.join("\n\n")}
`;

  await Promise.all([
    fs.writeFile(
      itemsOutput,
      itemsContents,
      "utf8",
    ),
    fs.writeFile(
      registryOutput,
      registryContents,
      "utf8",
    ),
  ]);

  console.log(`✓ Created ${itemsOutput}`);
  console.log(`✓ Created ${registryOutput}`);
}