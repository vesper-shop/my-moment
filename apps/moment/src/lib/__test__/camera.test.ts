import { describe, expect, it } from "vite-plus/test";
import { cameraSettings, captureTime, frame, lensName, position } from "../camera";
import { PHOTO } from "./photo";

describe("camera details", () => {
  it("recorded settings only", () => {
    expect(cameraSettings(PHOTO.exif)).toEqual([]);
    expect(
      cameraSettings({
        ...PHOTO.exif,
        focalLength: 5.96,
        focalLength35: 26,
        fNumber: 1.6,
        exposure: 0.005,
        exposureBias: -0.33,
        iso: 64,
      }),
    ).toEqual([
      { label: "Focal length", value: "26 mm" },
      { label: "Aperture", value: "f/1.6" },
      { label: "Shutter", value: "1/200 s" },
      { label: "ISO", value: "64" },
      { label: "Exposure", value: "−0.3 EV" },
      { label: "Scene light", value: "9.6 EV" },
    ]);
    expect(
      cameraSettings({ ...PHOTO.exif, focalLength: 23, exposure: 1.5, exposureBias: 0 }).map(
        ({ value }) => value,
      ),
    ).toEqual(["23 mm", "1.5 s", "0 EV"]);
  });

  it("lens without its camera and settings", () => {
    const lens = "iPhone 17 back dual wide camera 5.96mm f/1.6";
    expect(lensName({ ...PHOTO.exif, lens, focalLength: 5.960000038 })).toBe(
      "back dual wide camera · 5.96 mm",
    );
    expect(lensName({ ...PHOTO.exif, lens: "XF23mmF2 R WR" })).toBe("XF23mmF2 R WR");
    expect(lensName(PHOTO.exif)).toBeNull();
  });

  it("local capture time and zone", () => {
    expect(captureTime(PHOTO)).toEqual({
      time: "June 4, 2026 at 11:52:07 AM",
      zone: "Thursday · UTC+1",
    });
    expect(captureTime({ ...PHOTO, offset: 840 })).toEqual({
      time: "June 5, 2026 at 12:52:07 AM",
      zone: "Friday · UTC+14",
    });
    expect(captureTime({ ...PHOTO, offset: -210 }).zone).toBe("Thursday · UTC−3:30");
    expect(captureTime({ ...PHOTO, offset: -30 }).zone).toBe("Thursday · UTC−0:30");
  });

  it("only the day without a capture time", () => {
    expect(captureTime({ ...PHOTO, takenAt: null, offset: null })).toEqual({
      time: "June 4, 2026",
      zone: null,
    });
  });

  it("position with hemispheres and altitude", () => {
    expect(position(PHOTO)).toBeNull();
    expect(position({ geo: { lat: 51.456356, lng: -2.626819 }, altitude: 99.16 })).toBe(
      "51.45636° N, 2.62682° W · 99 m",
    );
    expect(position({ geo: { lat: -33.8568, lng: 151.2153 }, altitude: null })).toBe(
      "33.85680° S, 151.21530° E",
    );
  });

  it("megapixels and ratio", () => {
    expect(frame({ width: 5712, height: 4284 })).toBe("24.5 MP · 4:3");
    expect(frame({ width: 4284, height: 5712 })).toBe("24.5 MP · 3:4");
    expect(frame({ width: 4000, height: 1000 })).toBe("4.0 MP");
  });
});
