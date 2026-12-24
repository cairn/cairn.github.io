/* The words the engine and the places share. Nothing here runs. */
export type RGB = [number, number, number];
export type Box = { x: number; y: number; w: number; h: number };

/** One hour of the night. All colours are linear light, not hex. src/world/hours.json holds the seven hours of the page. */
export type Hour = {
  /** sky at the horizon, half way up, and high */
  sky: RGB[];
  /** light without a direction: from above, from below */
  up: RGB; low: RGB;
  /** the light that is baked into the maps (the 3D scene's sun): the moon, and at the end the sun */
  key: RGB;
  /** what distance turns into */
  air: RGB;
  /** sea of cloud: shade near and far, light near and far */
  cloud: RGB[];
  /** colour around the moon or the sun, and along the horizon */
  halo: RGB;
  /** falling snow */
  snow: RGB;
  /** below the picture, where the ground runs out */
  deep: RGB;
  /** a finished far picture is multiplied by this */
  far: RGB;
  /** 0 to 1 */
  stars: number; river: number;
};

/** "eye": you stand somewhere and look (things get smaller with distance). "side": a drawing seen exactly from the side, as long as you like. */
export type Camera =
  /** focal length in pixels, column and row the eye looks at, height of the eye, distance of the main figure, looking down in degrees */
  | { kind: "eye"; focal: number; col: number; row: number; eye: number; stand: number; pitch?: number; /** all of these but eye and stand may change from picture to picture: the place sets `lens` */ free?: boolean }
  /** pixels for one metre, where metre 0/0/0 lies in the picture, distance given to it, looking down in degrees, nearest distance and depth of the maps */
  | { kind: "side"; ppm: number; col: number; row: number; stand: number; pitch: number; near: number; range: number };

/** A strip of the maps that slides at its own speed. The one with speed 1 is the main one and lies at 0/0 of the maps. */
export type Layer = { rect: Box; speed: number; /** row of its top edge, in rows of the main strip */ y: number; /** repeats after its own width */ repeat?: boolean; /** added to its distance, for the air and the lamps */ away?: number; /** where it starts */ x?: number; /** its foot sinks into the cloud over this many rows */ mist?: number; /** nothing lies beyond its two ends: the ground falls away there. Otherwise it is mirrored */ ends?: boolean; /** it stands on the lower edge of the window, whatever its height: for things close to your eyes */ floor?: boolean };

export type RobotArt = {
  colour: string; facing: string; lantern: string;
  rects: Record<string, number[]>; face: Record<string, number[]>;
  /** where the handle of the lantern hangs in each picture */ hand?: Record<string, number[]>;
  /** where his pickaxe (picture k) lies, seen from that letter */ pick?: number[];
  /** the letter on his pack: it may not turn round when he does */ letter?: Record<string, number[]>;
  /** size of the lantern, middle of its flame, rows the fist covers */ lamp: { w: number; h: number; x: number; y: number; fist: number };
  /** 1 on the first screen */ size: number;
};
export type Fire = { /** where the light ends, where it is strong, how it hangs in the air */ edge: RGB; core: RGB; air: RGB };

/** What a place is made of. Everything that is not a number that moves is built into its shader, so nothing it does not use costs time. */
export type Place = {
  size: [number, number];
  camera: Camera;
  /** colour, facing, distance */
  maps: [string, string, string];
  /** far mountains. "picture": finished colours. "data": light and shade, coloured by the hour */
  far?: { src: string; kind: "picture" | "data"; size: [number, number]; y?: number; speed?: number; repeat?: boolean; /** it dissolves over so many of its last rows, for a camera that rises until its foot is seen */ mist?: number; /** for each range: ambient, key light, share of air */ ranges?: [number, number, number][] };
  layers?: Layer[];
  robot: RobotArt;
  hour: Hour;
  /** direction to the moon or sun for things that are pasted in: right, towards you, up. Must agree with the 3D scene */
  key: RGB;
  /** air starts at this distance and has closed after about three times the second number */
  air: [number, number];
  /** crystals that tint what is near: column, row, distance, height, 1 violet or 0 blue */
  gems?: number[][];
  /** stones that can glow: column, row, distance, size in pixels */
  glows?: number[][];
  /** further lamps with their own colour. The first `shadows` of them throw shadows (each costs as much as the lantern) */
  lamps?: number; shadows?: number;
  sky?: { /** row of the horizon and rows up to the top colour */ row: number; rise: number; /** no star below this row */ floor: number; speed?: number };
  river?: { x: number; y: number; dx: number; dy: number; width: number };
  clouds?: { banks: number; row: number; gap: number; from: number; speed?: number };
  /** moon or sun: column and row in the sky, radius. A place may move it (world.disc) and fade it (world.discPower) */
  disc?: { x: number; y: number; r: number; colour: RGB; halo: number; kind: "moon" | "sun" };
  /** 0 to 1, how much snow falls */
  snow?: number;
  /** material 4 is running water */
  water?: boolean;
  /** pixels the ground takes to run out below the maps */
  sink?: number;
  /** how far a shadow may miss its stone, in metres. Raise it when stones throw dots of shadow on themselves */
  bias?: number;
  fire?: Fire;
  /** the lantern is drawn and gives light. false: this place has only its own lamps */
  lantern?: boolean;
  /** width of the dithered seams and of the soft edge of shadows, 1 as on the first screen. Less for a view with small things */
  grain?: number;
  /** strength of the light that hangs in the air, 1 as on the first screen */
  haze?: number;
  /** your own lines of GLSL: `top` before main(), `cut` may empty the pixel (C=vec4(0.)), `sky` changes `col` behind the maps, `lit` changes `li` on them, `over` is the last word on `col` */
  glsl?: { top?: string; cut?: string; sky?: string; lit?: string; /** after the light, before the air: what fades here lies behind the glow and the lantern */ fade?: string; over?: string; /** after everything else: `frag` is finished, light times how much of it is there */ end?: string };
  /** names of your own uniforms (declare them in glsl.top) */
  uniforms?: string[];
  /** your own picture, as sampler tX */
  extra?: string;
};
