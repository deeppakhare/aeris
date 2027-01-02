export interface AqiBand {
  max: number;
  label: string;
  color: string;
}

const AQI_BANDS: readonly AqiBand[] = [
  { max: 50, label: "Good", color: "#7ad66b" },
  { max: 100, label: "Moderate", color: "#e9d44a" },
  { max: 150, label: "Unhealthy for sensitive groups", color: "#f3a14b" },
  { max: 200, label: "Unhealthy", color: "#e36f43" },
  { max: 300, label: "Very unhealthy", color: "#c85c8a" },
  { max: 500, label: "Hazardous", color: "#a5525e" },
];

export function aqiBand(aqi: number): AqiBand {
  const value = Math.max(0, aqi);
  return AQI_BANDS.find((band) => value <= band.max) ?? AQI_BANDS[AQI_BANDS.length - 1];
}

export function aqiColor(aqi: number): string {
  return aqiBand(aqi).color;
}
