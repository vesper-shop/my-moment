import type { PhotoReading, PhotoTones } from "~/types";

const BINS = 64;

export function photoTones(pixels: ArrayLike<number>): PhotoTones {
  const channels = [0, 1, 2].map(() => Array.from({ length: BINS }, () => 0));
  const count = pixels.length / 4;
  let sum = 0;
  let squares = 0;
  let shadows = 0;
  let highlights = 0;
  for (let index = 0; index < pixels.length; index += 4) {
    channels.forEach((bins, channel) => {
      bins[Math.floor((pixels[index + channel] * BINS) / 256)]++;
    });
    const light =
      (0.2126 * pixels[index] + 0.7152 * pixels[index + 1] + 0.0722 * pixels[index + 2]) / 255;
    sum += light;
    squares += light * light;
    if (light < 0.25) shadows++;
    if (light > 0.75) highlights++;
  }
  const brightness = sum / count;
  const peak = Math.max(...channels.flat());
  return {
    brightness,
    contrast: 2 * Math.sqrt(Math.max(0, squares / count - brightness * brightness)),
    shadows: shadows / count,
    highlights: highlights / count,
    channels: channels.map((bins) => bins.map((value) => Math.sqrt(value / peak))),
  };
}

export function toneKey({ brightness }: PhotoTones): string {
  if (brightness < 0.3) return "Low key";
  return brightness > 0.7 ? "High key" : "Balanced";
}

export const toneReadings = (tones: PhotoTones): PhotoReading[] =>
  [
    { label: "Brightness", share: tones.brightness },
    { label: "Contrast", share: tones.contrast },
    { label: "Shadows", share: tones.shadows },
    { label: "Highlights", share: tones.highlights },
  ].map(({ label, share }) => ({ label, value: `${Math.round(share * 100)}%` }));

export const tonePath = (bins: number[]) =>
  `M0 1 ${bins.map((value, index) => `L${index} ${(1 - value).toFixed(3)}`).join(" ")} L${bins.length - 1} 1 Z`;
