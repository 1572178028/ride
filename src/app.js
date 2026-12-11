import { readFilters, updateRegions } from "./features/filters/index.js";
import {
  ROUTES,
  ROUTE_ALIASES,
  ROUTE_METADATA,
  MAP_PATHS,
  getCachedRegionMap,
  getCachedRoutePlan,
  loadRegionMap,
  loadRoutePlan,
} from "./data/browser.js";
import { $, esc } from "./shared/dom.js";
import {
  FAVORITES_STORAGE_KEY,
  loadFavorites,
  saveFavorites,
} from "./features/favorites/storage.js";
import { matchesRoute, sortVariants } from "./domain/route-filters.js";
import { browseGroupId } from "./domain/route-groups.js";
import { routeCardHTML } from "./features/routes/card.js";
import { routeDetailHTML } from "./features/routes/detail.js";
import { supplyHTML } from "./features/routes/supply.js";
import { initPhotos, openPhoto } from "./features/photos/index.js";
import { initResearch } from "./features/research/index.js";
import { createMapController } from "./features/map/controller.js";
import { renderMapSVG } from "./features/map/svg.js";
import { toast } from "./shared/feedback.js";
export function startApp() {
  initPhotos();
  const resolveRouteId = (id) => (ROUTE_ALIASES || {})[id] || id;
  let saved = loadFavorites(ROUTES, resolveRouteId, () => localStorage);
  const initialHashParams = new URLSearchParams(location.hash.slice(1));
  let supplyKind = "all",
    favoritesOnly = initialHashParams.get("fav") === "1",
    mapRenderToken = 0,
    isComposing = false,
    selected =
      ROUTES.find(
        (r) => r.id === resolveRouteId(initialHashParams.get("route")),
      ) || ROUTES[0];
  function setSelectValue(selector, value, fallback = "all") {
    const el = $(selector);
    if (!el) return;
    const valid = [...el.options].some((o) => o.value === value);
    el.value = valid ? value : fallback;
  }
  function applyHashFilters(params) {
    favoritesOnly = params.get("fav") === "1";
    $("#search").value = params.get("q") || "";
    setSelectValue("#city-filter", params.get("city") || "all");
    updateRegions();
    setSelectValue("#region-filter", params.get("region") || "all");
    setSelectValue("#distance-filter", params.get("distance") || "all");
    setSelectValue("#parking-filter", params.get("parking") || "all");
    setSelectValue("#lane-filter", params.get("lane") || "all");
  }
  function buildHash(routeId) {
    const params = new URLSearchParams();
    params.set("route", routeId);
    const f = readFilters(favoritesOnly);
    if (f.search.trim()) params.set("q", f.search.trim());
    if (f.city !== "all") params.set("city", f.city);
    if (f.region !== "all") params.set("region", f.region);
    if (f.distance !== "all") params.set("distance", f.distance);
    if (f.parking !== "all") params.set("parking", f.parking);
    if (f.lane !== "all") params.set("lane", f.lane);
    if (f.favoritesOnly) params.set("fav", "1");
    return "#" + params.toString();
  }
  function syncHash() {
    if (selected) history.replaceState(null, "", buildHash(selected.id));
  }
  const mapController = createMapController({
    getSelected: () => selected,
    getSupplyKind: () => supplyKind,
    resetSupply: () => {
      supplyKind = "all";
      renderSupply();
    },
  });
  function updateFavoriteCount() {
    $("#saved-count").textContent = saved.size;
    $("#saved-filter").setAttribute("aria-pressed", String(favoritesOnly));
  }
  function toggleFavorite(id) {
    const pageScroll = scrollY;
    saved.has(id) ? saved.delete(id) : saved.add(id);
    try {
      saveFavorites(saved, () => localStorage);
    } catch {
      toast("当前浏览器无法保存收藏，关闭页面后可能丢失。");
    }
    renderList();
    updateFavoriteCount();
    scrollTo({ top: pageScroll, behavior: "instant" });
  }
  function matches(r) {
    return matchesRoute(r, readFilters(favoritesOnly), saved);
  }
  function renderList() {
    const focused = document.activeElement,
      focusKey = focused?.dataset?.select
        ? "select"
        : focused?.dataset?.save
          ? "save"
          : null,
      focusValue = focusKey && focused.dataset[focusKey];
    const listScroll = $("#route-list").scrollTop;
    const filtered = ROUTES.filter(matches),
      families = new Map();
    for (const route of filtered) {
      const group = browseGroupId(route);
      if (!families.has(group)) families.set(group, []);
      families.get(group).push(route);
    }
    if (filtered.length && !filtered.some((r) => r.id === selected?.id)) {
      selected =
        filtered.find(
          (r) =>
            r.id ===
            ROUTES.find((v) => v.id === filtered[0].familyId)?.preferredPlanId,
        ) || filtered[0];
      renderDetail();
    }
    const picker = $("#selected-heading .variant-picker");
    if (filtered.length && picker) {
      const html = variantPickerHTML(selected);
      if (picker.outerHTML !== html) picker.outerHTML = html;
    }
    $("#result-count").textContent =
      `${new Set(filtered.map(r => r.familyId)).size} 条主线 · ${filtered.length} 种里程方案${favoritesOnly ? " · 我的收藏" : ""}`;
    $("#route-list").innerHTML = [...families.values()]
      .map((variants) => routeCardHTML(variants, { selected, saved }))
      .join("");
    if (!filtered.length) {
      $("#route-list").innerHTML =
        `<div class="empty"><h3>${favoritesOnly ? "还没有符合条件的收藏" : "没有符合条件的路线"}</h3><p>${$("#lane-filter").value === "dedicated" ? "当前暂无已确认覆盖自行车专用道的路线；隔离绿道不等于自行车专用道。" : "试试其他距离、时段或关键词。"}</p><button class="secondary" id="clear-filters">重置筛选</button></div>`;
      $("#route-view").hidden = true;
      $("#clear-filters").onclick = clearFilters;
      return;
    }
    $("#route-view").hidden = false;
    // Keep selection visible inside the sidebar without moving the page.
    const list = $("#route-list"),
      card = list.querySelector(".selected");
    list.scrollTop = listScroll;
    if (card) {
      const c = card.getBoundingClientRect(),
        l = list.getBoundingClientRect();
      if (innerWidth <= 760) list.scrollLeft += c.left - l.left - 2;
      else if (c.top < l.top) list.scrollTop += c.top - l.top - 2;
      else if (c.bottom > l.bottom) list.scrollTop += c.bottom - l.bottom + 2;
    }
    if (focusKey) {
      const target = [...list.querySelectorAll(`[data-${focusKey}]`)].find(
        (el) => el.dataset[focusKey] === focusValue,
      );
      target?.focus({ preventScroll: true });
    }
    syncHash();
  }
  function variantPickerHTML(r) {
    const variants = ROUTES.filter(
      (v) => browseGroupId(v) === browseGroupId(r) && matches(v),
    ).sort(sortVariants);
    return `<div class="variant-picker" role="group" aria-label="选择本路线里程方案"><span>同一片区 · 选择骑行方案</span><div>${variants.map((v) => `<button data-variant="${v.id}" aria-pressed="${v.id === r.id}">${v.distance.toFixed(1)} km <small>${esc(v.shortTitle || v.shape)}</small></button>`).join("")}</div><p>同一片区只显示一个路线入口。各方案的道路与停车起点可能不同，请按当前方案的地图和导航出发。</p></div>`;
  }
  $("#selected-heading").addEventListener("click", (e) => {
    const button = e.target.closest("[data-variant]");
    if (!button) return;
    selected = ROUTES.find((r) => r.id === button.dataset.variant);
    renderDetail();
    renderList();
  });
  function clearFilters() {
    favoritesOnly = false;
    $("#search").value = "";
    $("#distance-filter").value = "all";
    $("#parking-filter").value = "all";
    $("#lane-filter").value = "all";
    $("#city-filter").value = "all";
    $("#region-filter").value = "all";
    updateRegions();
    updateFavoriteCount();
    renderList();
  }
  function renderMap(r) {
    const options = {
      supplyKind,
      markerScale: innerWidth <= 760 ? 2.4 : 1,
    };
    const path = MAP_PATHS[r.id];
    const cachedMap = getCachedRegionMap(r.region);
    const cachedPlan = getCachedRoutePlan(r.id);
    const token = ++mapRenderToken;
    if (cachedMap !== undefined && cachedPlan !== undefined) {
      $("#map-container").innerHTML = renderMapSVG(r, {
        ...options,
        path,
        mapData: cachedMap,
        plan: cachedPlan,
      });
      return;
    }
    $("#map-container").innerHTML = `<div class="map-loading" role="status" aria-live="polite"><img class="map-loading-preview" src="assets/maps/${esc(r.id)}.svg" alt="${esc(r.title)}路线地图预览" decoding="async"><span>正在加载交互地图…</span></div>`;
    Promise.all([loadRegionMap(r.region), loadRoutePlan(r.id)])
      .then(([mapData, plan]) => {
        if (token !== mapRenderToken) return;
        $("#map-container").innerHTML = renderMapSVG(r, {
          ...options,
          path,
          mapData,
          plan,
        });
      })
      .catch(() => {
        if (token !== mapRenderToken) return;
        $("#map-container").innerHTML = `<div class="map-error" role="alert"><p>交互地图加载失败，请检查网络后重试。</p><button class="secondary" type="button" id="retry-map">重新加载地图</button></div>`;
        $("#retry-map").onclick = () => renderMap(r);
      });
  }
  function renderDetail() {
    const r = selected,
      p = r.parking;
    if (
      supplyKind !== "all" &&
      !(r.supply || r.food).some((f) => f.kind === supplyKind)
    ) {
      supplyKind = "all";
    }
    document.title = `${r.title} · 骑遇`;
    mapController.reset();
    $("#selected-heading").innerHTML =
      `<div class="route-topline"><span>ROUTE ${ROUTES.find((v) => v.id === r.familyId).number} / ${esc(r.area)}</span><span class="tag">${r.shape}</span></div><h2>${esc(r.title)}</h2><p class="selected-subtitle">${esc(r.subtitle)}</p><div class="route-summary${p.feeType !== "free" ? " paid-summary" : ""}"><div><strong><span class="km">${r.distance.toFixed(1)}</span> <span>km</span></strong><small>总骑行里程 · 估算</small></div><div><strong>${r.duration}</strong><small>骑行时间 · 不含探店</small></div><div><strong>${r.level}</strong><small>线路强度</small></div><div><strong>${esc(p.feeBasis === "user-default-roadside" ? "默认免费" : p.feeType !== "free" ? p.priceSummary || p.price : "¥0")}</strong><small>${p.feeType !== "free" ? "停车资料 · 见费用条件" : "满足条件时的停车费"}</small></div></div>${variantPickerHTML(r)}`;
    renderMap(r);
    $("#poi-popup").hidden = true;
    $("#route-detail").innerHTML = routeDetailHTML(r, { supplyKind });
    $("#copy-stops").onclick = async () => {
      const text = [
        r.title,
        `${r.distance.toFixed(1)} km · ${r.shape}`,
        `停车：${p.name}｜${p.rule}（公开资料依据，出发前确认）`,
        r.stops
          .map((s) => s.name)
          .concat([p.name])
          .join(" → "),
      ].join("\n");
      try {
        await navigator.clipboard.writeText(text);
        toast("途经点已复制，可在地图 App 中逐个搜索。");
      } catch {
        const t = document.createElement("textarea");
        t.value = text;
        t.style.position = "fixed";
        t.style.left = "-9999px";
        document.body.append(t);
        t.select();
        const ok = document.execCommand("copy");
        t.remove();
        toast(ok ? "途经点已复制。" : "复制失败，请从“一路怎么骑”手动复制。");
      }
    };
    syncHash();
  }
  function renderSupply() {
    $("#supply-content").innerHTML = supplyHTML(selected, supplyKind);
    mapController.reset();
    renderMap(selected);
    $("#poi-popup").hidden = true;
  }
  $("#route-detail").addEventListener("click", (e) => {
    const photo = e.target.closest("[data-photo]");
    if (photo) {
      const owner =
        (selected.researchExtensions || []).find(
          (c) => c.id === photo.dataset.photoOwner,
        ) || selected;
      openPhoto(Number(photo.dataset.photo), owner);
      return;
    }
    const filter = e.target.closest("[data-supply-kind]");
    if (filter) {
      supplyKind = filter.dataset.supplyKind;
      renderSupply();
      return;
    }
    const locate = e.target.closest("[data-locate]");
    if (locate) mapController.openPoi(locate.dataset.locate, true);
  });
  $("#route-list").addEventListener("click", (e) => {
    const save = e.target.closest("[data-save]");
    if (save) {
      toggleFavorite(save.dataset.save);
      return;
    }
    const card = e.target.closest("[data-select]");
    if (card) {
      selected = ROUTES.find((r) => r.id === card.dataset.select);
      renderDetail();
      renderList();
      $("#route-view").scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    }
  });
  $("#city-filter").onchange = () => {
    updateRegions();
    renderList();
  };
  const searchInput = $("#search");
  searchInput.addEventListener("compositionstart", () => {
    isComposing = true;
  });
  searchInput.addEventListener("compositionend", () => {
    isComposing = false;
    renderList();
  });
  searchInput.addEventListener("input", (e) => {
    if (e.isComposing || isComposing) return;
    renderList();
  });
  [
    "#region-filter",
    "#distance-filter",
    "#parking-filter",
    "#lane-filter",
  ].forEach((sel) => $(sel).addEventListener("change", renderList));
  $("#saved-filter").onclick = () => {
    favoritesOnly = !favoritesOnly;
    updateFavoriteCount();
    renderList();
  };
  $("#saved-nav").onclick = () => {
    favoritesOnly = true;
    updateFavoriteCount();
    renderList();
    $("#route-library").scrollIntoView({ behavior: "smooth" });
  };
  const dialog = $("#coverage-dialog");
  $("#coverage-button").onclick = () => dialog.showModal();
  dialog.querySelector(".dialog-close").onclick = () => dialog.close();
  dialog.querySelector(".dialog-close-action").onclick = () => dialog.close();
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
  });
  window.addEventListener("hashchange", () => {
    const params = new URLSearchParams(location.hash.slice(1));
    const id = resolveRouteId(params.get("route")),
      r = ROUTES.find((r) => r.id === id);
    if (r) {
      const hasFilters = ["q", "city", "region", "distance", "parking", "lane", "fav"].some((k) => params.has(k));
      if (hasFilters) {
        applyHashFilters(params);
        updateFavoriteCount();
      } else {
        clearFilters();
      }
      selected = r;
      renderDetail();
      renderList();
    }
  });
  window.addEventListener("storage", (e) => {
    if (e.key && e.key !== FAVORITES_STORAGE_KEY) return;
    saved = loadFavorites(ROUTES, resolveRouteId, () => localStorage);
    updateFavoriteCount();
    renderList();
  });
  matchMedia("(max-width: 760px)").addEventListener("change", () => {
    if (selected && !$("#route-view").hidden) {
      mapController.reset();
      renderMap(selected);
    }
  });
  $("#coverage-region-count").textContent = ROUTE_METADATA.regionCount;
  $("#total-routes").textContent = String(
    new Set(ROUTES.map((r) => r.familyId)).size,
  ).padStart(2, "0");
  $("#total-parking").textContent = String(
    ROUTE_METADATA.parkingCount,
  ).padStart(2, "0");
  $("#ending-count").textContent = new Set(ROUTES.map((r) => r.familyId)).size;
  $("#coverage-count").textContent = new Set(
    ROUTES.map((r) => r.familyId),
  ).size;
  $("#total-plans").textContent = String(ROUTES.length).padStart(2, "0");
  const updatedEl = $("#catalog-updated");
  if (updatedEl && ROUTE_METADATA.updated) {
    updatedEl.setAttribute("datetime", ROUTE_METADATA.updated);
    updatedEl.textContent = ROUTE_METADATA.updated.replace(/-/g, ".");
  }
  document
    .querySelectorAll(".plan-count")
    .forEach((el) => (el.textContent = ROUTES.length));
  initResearch();
  applyHashFilters(initialHashParams);
  updateFavoriteCount();
  renderDetail();
  renderList();
}
