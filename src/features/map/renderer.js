import { MAP_DATA, REGIONAL_PLANS } from "../../data/index.js";
import { renderMapSVG } from "./svg.js";
import { renderStudySVG } from "./study.js";

export function makeMapSVG(route, options = {}) {
  if (route.research && route.network) return renderStudySVG(route);
  return renderMapSVG(route, {
    ...options,
    path: MAP_DATA.paths[route.id],
    mapData: MAP_DATA.maps[route.region],
    plan: REGIONAL_PLANS[route.id],
  });
}
