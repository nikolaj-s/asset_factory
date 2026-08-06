import { CONFIG } from "../config/config.js";
import { getPosterCorners, moveToward } from "./helperFunctions.js";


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

export default makeTapeOverlay;