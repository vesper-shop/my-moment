import { describe, expect, it } from "vite-plus/test";
import { photoTones, toneKey, tonePath, toneReadings } from "../tones";

const pixels = (...lights: number[]) => lights.flatMap((light) => [light, light, light, 255]);

describe("photo tones", () => {
  it("light of every pixel", () => {
    const tones = photoTones(pixels(0, 0, 0, 255));
    expect(toneReadings(tones)).toEqual([
      { label: "Brightness", value: "25%" },
      { label: "Contrast", value: "87%" },
      { label: "Shadows", value: "75%" },
      { label: "Highlights", value: "25%" },
    ]);
    expect(tones.channels[0][0]).toBe(1);
    expect(tones.channels[0][63]).toBeCloseTo(Math.sqrt(1 / 3));
  });

  it("dark, balanced and bright photos", () => {
    expect(toneKey(photoTones(pixels(20, 40)))).toBe("Low key");
    expect(toneKey(photoTones(pixels(120, 140)))).toBe("Balanced");
    expect(toneKey(photoTones(pixels(220, 240)))).toBe("High key");
  });

  it("closed histogram outline", () => {
    expect(tonePath([0, 1])).toBe("M0 1 L0 1.000 L1 0.000 L1 1 Z");
  });
});
