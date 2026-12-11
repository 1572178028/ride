import { ROUTES } from "./routes/index.js";
import EXPANSION_CANDIDATES from "./candidates/index.js";
import MAP_PATHS from "./generated/paths.js";
import PLAN_IDS from "./generated/plan-ids.js";
import NAVIGATION_GEOMETRY from "./generated/navigation.js";
import ROUTE_ALIASES from "./aliases.js";
import labels from "./labels.js";
import { summarizeCatalog } from "../domain/catalog-summary.js";

export {
  ROUTES,
  EXPANSION_CANDIDATES,
  MAP_PATHS,
  NAVIGATION_GEOMETRY,
  ROUTE_ALIASES,
};

export const CITY_LABELS = labels.cities;
export const REGION_LABELS = labels.regions;
export const ROUTE_METADATA = summarizeCatalog(
  ROUTES,
  EXPANSION_CANDIDATES,
  "2026-12-10",
);

const regionMapCache = new Map();
const regionMapPending = new Map();
const routePlanCache = new Map();
const routePlanPending = new Map();

export function getCachedRegionMap(region) {
  return regionMapCache.get(region);
}

export function getCachedRoutePlan(routeId) {
  if (!PLAN_IDS.has(routeId)) return null;
  return routePlanCache.has(routeId) ? routePlanCache.get(routeId) : undefined;
}

export function loadRegionMap(region) {
  if (regionMapCache.has(region)) {
    return Promise.resolve(regionMapCache.get(region));
  }
  if (regionMapPending.has(region)) {
    return regionMapPending.get(region);
  }
  const url = new URL(`./generated/maps/${region}.json`, import.meta.url);
  const request = fetch(url)
    .then((response) => {
      if (!response.ok) {
        throw new Error(`Failed to load map chunk ${region}: ${response.status}`);
      }
      return response.json();
    })
    .then((data) => {
      regionMapCache.set(region, data);
      regionMapPending.delete(region);
      return data;
    })
    .catch((error) => {
      regionMapPending.delete(region);
      throw error;
    });
  regionMapPending.set(region, request);
  return request;
}

export function loadRoutePlan(routeId) {
  if (!PLAN_IDS.has(routeId)) {
    routePlanCache.set(routeId, null);
    return Promise.resolve(null);
  }
  if (routePlanCache.has(routeId)) {
    return Promise.resolve(routePlanCache.get(routeId));
  }
  if (routePlanPending.has(routeId)) {
    return routePlanPending.get(routeId);
  }
  const url = new URL(`./generated/plans/${routeId}.json`, import.meta.url);
  const request = fetch(url)
    .then((response) => {
      if (response.status === 404) {
        return null;
      }
      if (!response.ok) {
        throw new Error(`Failed to load plan chunk ${routeId}: ${response.status}`);
      }
      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        return null;
      }
      return response.json();
    })
    .then((data) => {
      routePlanCache.set(routeId, data);
      routePlanPending.delete(routeId);
      return data;
    })
    .catch((error) => {
      routePlanPending.delete(routeId);
      throw error;
    });
  routePlanPending.set(routeId, request);
  return request;
}
