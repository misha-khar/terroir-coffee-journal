// iPhone launch screens (portrait). iOS only uses an image that matches the
// phone's screen exactly: [width, height, pixel ratio], files in public/launch.
const SCREENS = [
  [375, 667, 2],
  [414, 736, 3],
  [375, 812, 3],
  [414, 896, 2],
  [414, 896, 3],
  [390, 844, 3],
  [428, 926, 3],
  [393, 852, 3],
  [430, 932, 3],
  [402, 874, 3],
  [420, 912, 3],
  [440, 956, 3],
] as const

export const LAUNCH_IMAGES = SCREENS.map(([w, h, ratio]) => ({
  url: `/launch/${w * ratio}x${h * ratio}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: portrait)`,
}))
