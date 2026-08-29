export const CONFIG = {
  icon: {
    size: 64,
    padding: 0,
    fit: "cover",
    position: "centre",
  },

  preview: {
    maxSize: 640,
    artworkScale: 0.84,
    blend: "multiply",
  },

  texture: {
    /*
     * Two side-by-side 2× sprites:
     *
     * North: 128×256
     * West:  128×256
     * Sheet: 256×256
     */
    width: 256,
    height: 256,

    cellWidth: 128,
    cellHeight: 256,

    renderScale: 8,
    shear: 0.53,
    /*
     * Initial flat-art limits before the affine transformation.
     */
    flatMaxWidth: 100,
    flatMaxHeight: 110,

    /*
     * Fallback transformed limits.
     */
    transformedMaxWidth: 62,
    transformedMaxHeight: 130,

    cellPaddingX: 2,
    cellPaddingY: 2,

    /*
     * Prevent makeCell from enlarging posters beyond the dimensions
     * produced by makeSkewedArt.
     */
    maximizeArtwork: false,

   

   output: {
      sharpenSigma: 0.35,
      sharpenM1: 0.45,
      sharpenM2: 0.8,
      saturation: 1.02,
      brightness: 1.0,
    },

    landscapeCrop: {
      enabled: false,
    },

    tape: {
      enabled: false,
    },

    thumbtacks: {
      enabled: true,

      radius: 2.6,
      insetX: 6,
      insetY: 6,

      colour: "#a62d2d",
      rimColour: "#641919",
      highlightColour: "#ffd0c7",

      shadowColour: "#000000",
      shadowOpacity: 0.35,
      shadowOffsetX: 1.4,
      shadowOffsetY: 1.6,
    },

    north: {
      matrix: [
        [1, 0],
        [-0.53, 1],
      ],
      centerX: 33,
      bottom: 139,
    },

    west: {
      matrix: [
        [1, 0],
        [0.53, 1],
      ],
      centerX: 97,
      bottom: 139,
    },

     landscape: {
      transformedMaxWidth: 60,
      transformedMaxHeight: 82,
      bottom: 139,
    },

    portrait: {
      transformedMaxWidth: 62,
      transformedMaxHeight: 140,
      bottom: 139,
    },
  },
};

export const TRANSPARENT = {
  r: 0,
  g: 0,
  b: 0,
  alpha: 0,
};