import type { CaptureTime, PhotoExif, PhotoFacts, PhotoItem, PhotoReading } from "~/types";

const RATIOS = [
  [1, 1],
  [5, 4],
  [4, 3],
  [3, 2],
  [16, 9],
];

const signed = (value: number) => {
  const size = Number(Math.abs(value).toFixed(1));
  if (size === 0) return "0";
  return `${value < 0 ? "−" : "+"}${size}`;
};

export function cameraSettings(exif: PhotoExif): PhotoReading[] {
  const { focalLength, focalLength35, fNumber, exposure, exposureBias, iso } = exif;
  const focal = focalLength35 === null ? focalLength : focalLength35;
  return [
    { label: "Focal length", value: focal === null ? null : `${Math.round(focal)} mm` },
    { label: "Aperture", value: fNumber === null ? null : `f/${Number(fNumber.toFixed(1))}` },
    {
      label: "Shutter",
      value:
        exposure === null
          ? null
          : exposure >= 1
            ? `${Number(exposure.toFixed(1))} s`
            : `1/${Math.round(1 / exposure)} s`,
    },
    { label: "ISO", value: iso === null ? null : String(iso) },
    { label: "Exposure", value: exposureBias === null ? null : `${signed(exposureBias)} EV` },
    {
      label: "Scene light",
      value:
        fNumber === null || exposure === null || iso === null
          ? null
          : `${Math.log2((100 * fNumber * fNumber) / (exposure * iso)).toFixed(1)} EV`,
    },
  ].flatMap(({ label, value }) => (value === null ? [] : [{ label, value }]));
}

export function lensName({ lens, focalLength }: PhotoExif): string | null {
  const parts = [
    lens === null
      ? null
      : lens.replace(/^.*?(?=\b(?:back|front)\b)/, "").replace(/ [\d.]+mm f\/[\d.]+$/, ""),
    focalLength === null ? null : `${Number(focalLength.toFixed(2))} mm`,
  ].filter((part) => part !== null);
  return parts.length === 0 ? null : parts.join(" · ");
}

export function captureTime({
  date,
  takenAt,
  offset,
}: Pick<PhotoItem, "date" | "takenAt" | "offset">): CaptureTime {
  if (takenAt === null)
    return { time: new Date(date).toLocaleDateString("en-US", { dateStyle: "long" }), zone: null };
  const style: Intl.DateTimeFormatOptions = { dateStyle: "long", timeStyle: "medium" };
  if (offset === null)
    return { time: new Date(takenAt).toLocaleString("en-US", style), zone: null };
  const local = new Date(Date.parse(takenAt) + offset * 60_000);
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  return {
    time: local.toLocaleString("en-US", { ...style, timeZone: "UTC" }),
    zone: [
      local.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }),
      `UTC${offset < 0 ? "−" : "+"}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`,
    ].join(" · "),
  };
}

export function position({ geo, altitude }: Pick<PhotoItem, "geo" | "altitude">): string | null {
  if (geo === null) return null;
  const degrees = [
    `${Math.abs(geo.lat).toFixed(5)}° ${geo.lat < 0 ? "S" : "N"}`,
    `${Math.abs(geo.lng).toFixed(5)}° ${geo.lng < 0 ? "W" : "E"}`,
  ].join(", ");
  return altitude === null ? degrees : `${degrees} · ${Math.round(altitude)} m`;
}

export function frame({ width, height }: Pick<PhotoItem, "width" | "height">): string {
  const pixels = `${((width * height) / 1_000_000).toFixed(1)} MP`;
  const ratio = Math.max(width, height) / Math.min(width, height);
  const known = RATIOS.find(([long, short]) => Math.abs(long / short - ratio) < 0.01);
  if (!known) return pixels;
  return `${pixels} · ${(width < height ? known.toReversed() : known).join(":")}`;
}

export function photoFacts(photo: PhotoItem): PhotoFacts {
  const { camera, film } = photo.exif;
  const names = [camera, film].filter((name) => name !== null);
  return {
    place: photo.place,
    position: position(photo),
    ...captureTime(photo),
    camera: names.length === 0 ? null : names.join(" · "),
    lens: lensName(photo.exif),
    settings: cameraSettings(photo.exif),
    frame: frame(photo),
  };
}
