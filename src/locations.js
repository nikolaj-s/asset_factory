import path from "node:path";

export const ROOT = process.cwd();

export const DIRS = {
  src: path.join(ROOT, ("imageSource")),
  results: path.join(ROOT, "results"),
  templates: path.join(ROOT, "templates"),
};

export const FILES = {
  paper: path.join(DIRS.templates, "paper.png"),
  northFrame: path.join(DIRS.templates, "frame_north.png"),
  westFrame: path.join(DIRS.templates, "frame_west.png"),
  iconFrame: path.join(DIRS.templates, "frame_icon.png"),
};
