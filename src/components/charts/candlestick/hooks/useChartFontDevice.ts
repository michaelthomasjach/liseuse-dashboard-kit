import { useEffect, useState } from "react";
import { CHART_FONT_MOBILE_QUERY, type ChartFontDevice } from "../chartFontScales";

function matches(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(CHART_FONT_MOBILE_QUERY).matches;
}

/** L'appareil dont le graphique applique les tailles du texte : « mobile » sur un téléphone (voir
 *  `CHART_FONT_MOBILE_QUERY`), « desktop » ailleurs. Suit la rotation et le redimensionnement de la fenêtre. */
export function useChartFontDevice(): ChartFontDevice {
  const [mobile, setMobile] = useState(matches);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia(CHART_FONT_MOBILE_QUERY);
    const onChange = () => setMobile(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return mobile ? "mobile" : "desktop";
}
