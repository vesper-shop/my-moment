export const MAPBOX_TOKEN =
  "pk.eyJ1IjoicGxlYXN1cmUxMjM0IiwiYSI6ImNtazJ2MXFwZDBiaDUzY3M4aXhnNGRxaWwifQ.v_BxUgGMO-diXUrd_juyQw";

export const staticMap = (theme: string, lat: number, lng: number) =>
  `https://api.mapbox.com/styles/v1/mapbox/${theme}-v11/static/${lng},${lat},13/480x160@2x?access_token=${MAPBOX_TOKEN}&logo=false&attribution=false`;
