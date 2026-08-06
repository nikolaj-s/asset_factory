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

export const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };