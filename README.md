# Asset Factory

Asset Factory is a Node.js utility for automatically converting images into **Project Zomboid poster assets**.

Instead of manually creating every icon, preview, and texture, simply place your source images into the `imageSource` folder and Asset Factory will generate everything required for your poster mod.

## Features

* Batch converts multiple images
* Generates poster textures
* Generates inventory icons
* Generates preview images
* Supports portrait and landscape images
* Optional NSFW asset handling

## Folder Structure

```
AssetFactory/
├── imageSource/      # Place images here
├── output/           # Generated assets
├── templates/        # Paper/frame templates
├── index.js
├── package.json
└── README.md
```

## Usage

1. Copy the images you want to convert into the `imageSource` folder.

2. Open a terminal in the Asset Factory directory.

3. Run the generator:

```bash
node index.js <NAME>
```

Example:

```bash
node index.js MyPosterPack
```

This will generate the complete set of Project Zomboid poster assets using **MyPosterPack** as the asset prefix.

## NSFW Assets

To generate assets that should be marked as NSFW, add the optional second parameter:

```bash
node index.js <NAME> nsfw
```

Example:

```bash
node index.js AnimeCollection nsfw
```

If the second parameter is omitted, assets are generated as normal.

## Command Arguments

| Argument | Required   | Description                                     |
| -------- | ---------- | ----------------------------------------------- |
| `NAME`   | ✅ Yes      | Name/prefix used when generating poster assets. |
| `nsfw`   | ❌ Optional | Marks generated assets as NSFW.                 |

## Supported Formats

Input images may be any format supported by Sharp, including:

* PNG
* JPG / JPEG
* WebP
* TIFF
* GIF (first frame)

## Output

For each source image, Asset Factory generates the required Project Zomboid assets, including:

* Poster texture
* Inventory icon
* Preview image

The generated assets are written to the output directory, ready to be imported into your Project Zomboid mod.

## Notes

* Every image inside `imageSource` will be processed.
* Existing generated assets may be overwritten.
* Landscape and portrait images are automatically fitted to the poster template.
* Higher resolution source images generally produce better results.

---
