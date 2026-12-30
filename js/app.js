/* ==========================================================================
   Bản đồ Liquid Glass — chỉ dùng dịch vụ mở:
   - MapLibre GL JS       (hiển thị bản đồ, MIT/BSD)
   - OpenFreeMap          (kiểu bản đồ Liberty, dữ liệu OpenStreetMap, ODbL)
   - Photon (Komoot)      (tìm địa điểm theo OpenStreetMap)
   - Valhalla (OSM Germany) (chỉ đường xe máy / ô tô / đi bộ)
   - Esri World_Imagery   (ảnh vệ tinh, tuỳ chọn)
   ========================================================================== */

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const SATELLITE_TILES = [
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
];
const GEOCODER_URL = "https://photon.komoot.io/api/";
const ROUTER_URL = "https://valhalla1.openstreetmap.de/route";

const VN_CENTER = [106.0, 16.2]; // [lng, lat]
// Khung nhìn ban đầu bao gồm cả Hoàng Sa và Trường Sa
const VN_BOUNDS = [
  [102.0, 6.5],
  [118.0, 23.5],
];
const COSTING = { motorcycle: "motorcycle", car: "auto", walk: "pedestrian" };
// Giây phạt khi tuyến vượt biên giới quốc gia. Giá trị lớn để tuyến nội địa
// không đi qua Lào/Campuchia chỉ vì ngắn hơn một chút.
const BORDER_CROSSING_COST = 43200;
const MODE_LABEL = { motorcycle: "Xe máy", car: "Ô tô", walk: "Đi bộ" };

const state = {
  map: null,
  ready: false,
  origin: null, // { name, lngLat: [lng, lat] }
  destination: null,
  mode: "motorcycle",
  markers: { origin: null, destination: null },
};

const $ = (id) => document.getElementById(id);

// ---------- Khởi tạo bản đồ ----------

// Style gốc hiển thị name_en; đổi sang name (tên OSM, với Việt Nam là tiếng Việt).
function preferLocalNames(node) {
  if (Array.isArray(node)) {
    if (node.length === 2 && node[0] === "get" && node[1] === "name_en") {
      return ["get", "name"];
    }
    return node.map(preferLocalNames);
  }
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node).map(([k, v]) => [k, preferLocalNames(v)])
    );
  }
  return node;
}

async function init() {
  const res = await fetch(STYLE_URL);
  if (!res.ok) throw new Error(`Không tải được kiểu bản đồ (${res.status})`);
  const style = preferLocalNames(await res.json());

  const map = new maplibregl.Map({
    container: "map",
    style,
    bounds: VN_BOUNDS,
    fitBoundsOptions: { padding: 40 },
    minZoom: 3,
    maxZoom: 19,
    // Màn hình Retina có mật độ điểm ảnh 2x hoặc hơn, vẽ bản đồ vector rất nặng.
    // Giới hạn 1,5x giúp zoom mượt hơn, chữ vẫn rõ.
    pixelRatio: Math.min(window.devicePixelRatio || 1, 1.5),
    attributionControl: { compact: true },
  });
  state.map = map;

  map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
  map.on("load", () => {
    state.ready = true;
    addSatelliteLayer(style);
    addRouteLayer();
    addArchipelagoLayer();
  });
  map.on("error", (e) => console.warn("MapLibre:", e.error?.message || e));
  map.on("click", onMapClick);

  bindUI();
}

function addSatelliteLayer(style) {
  const map = state.map;
  map.addSource("satellite", {
    type: "raster",
    tiles: SATELLITE_TILES,
    tileSize: 256,
    maxzoom: 19,
    attribution: "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
  });
  // Đặt dưới lớp chữ để nhãn địa danh vẫn hiện khi bật vệ tinh
  const firstSymbol = style.layers.find((l) => l.type === "symbol")?.id;
  map.addLayer(
    { id: "satellite", type: "raster", source: "satellite", layout: { visibility: "none" } },
    firstSymbol
  );
}

// Hoàng Sa và Trường Sa thuộc chủ quyền Việt Nam, nên được thể hiện trên bản đồ
// theo quy định về bản đồ của Việt Nam.
const VN_ARCHIPELAGOS = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "Quần đảo Hoàng Sa\n(Việt Nam)" },
      geometry: { type: "Point", coordinates: [112.3, 16.5] },
    },
    {
      type: "Feature",
      properties: { name: "Quần đảo Trường Sa\n(Việt Nam)" },
      geometry: { type: "Point", coordinates: [114.0, 10.0] },
    },
  ],
};

function addArchipelagoLayer() {
  const map = state.map;
  map.addSource("archipelagos", { type: "geojson", data: VN_ARCHIPELAGOS });
  map.addLayer({
    id: "archipelago-dot",
    type: "circle",
    source: "archipelagos",
    paint: {
      "circle-radius": 5,
      "circle-color": "#dc2626",
      "circle-stroke-width": 2,
      "circle-stroke-color": "#ffffff",
    },
  });
  map.addLayer({
    id: "archipelago-label",
    type: "symbol",
    source: "archipelagos",
    layout: {
      "text-field": ["get", "name"],
      "text-font": ["Noto Sans Regular"],
      "text-size": 13,
      "text-offset": [0, 0.9],
      "text-anchor": "top",
      "text-allow-overlap": true,
    },
    paint: {
      "text-color": "#7f1d1d",
      "text-halo-color": "#ffffff",
      "text-halo-width": 1.5,
    },
  });
}

function addRouteLayer() {
  const map = state.map;
  map.addSource("route", { type: "geojson", data: emptyFC() });
  map.addLayer({
    id: "route-halo",
    type: "line",
    source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#ffffff", "line-width": 11, "line-opacity": 0.9 },
  });
  map.addLayer({
    id: "route-line",
    type: "line",
    source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": "#2563eb", "line-width": 6 },
  });
}

const emptyFC = () => ({ type: "FeatureCollection", features: [] });

// ---------- Tìm kiếm địa điểm ----------

async function searchPlaces(query, signal) {
  const params = new URLSearchParams({
    q: query,
    limit: "6",
    lang: "default",
    lat: String(VN_CENTER[1]),
    lon: String(VN_CENTER[0]),
  });
  const res = await fetch(`${GEOCODER_URL}?${params}`, { signal });
  if (!res.ok) throw new Error(`Tìm kiếm lỗi (${res.status})`);
  const data = await res.json();

  return data.features
    .filter((f) => !f.properties.countrycode || f.properties.countrycode === "VN")
    .map((f) => {
      const p = f.properties;
      return {
        name: p.name || p.street || "Không tên",
        sub: [p.street, p.district, p.city].filter(Boolean).join(", "),
        lngLat: f.geometry.coordinates,
      };
    });
}

function bindSearchField(kind) {
  const input = $(kind);
  const list = $(`${kind}Suggest`);
  let timer = null;
  let controller = null;

  input.addEventListener("input", () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) return hideList(list);

    timer = setTimeout(async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        renderSuggestions(kind, await searchPlaces(q, controller.signal));
      } catch (err) {
        if (err.name !== "AbortError") {
          hideList(list);
          toast(err.message);
        }
      }
    }, 300); // chờ người dùng gõ xong, tránh gọi API liên tục
  });

  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") hideList(list);
    if (e.key === "Enter") {
      const first = list.querySelector("button");
      if (first) {
        e.preventDefault();
        first.click();
      }
    }
  });

  input.addEventListener("blur", () => hideList(list));
}

function renderSuggestions(kind, results) {
  const list = $(`${kind}Suggest`);
  if (!results.length) {
    const li = document.createElement("li");
    li.className = "muted";
    li.textContent = "Không tìm thấy địa điểm phù hợp";
    list.replaceChildren(li);
    list.hidden = false;
    return;
  }

  list.replaceChildren(
    ...results.map((r) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";

      const name = document.createElement("span");
      name.className = "s-name";
      name.textContent = r.name;
      const sub = document.createElement("span");
      sub.className = "s-sub";
      sub.textContent = r.sub;

      btn.append(name, sub);
      // Giữ focus ở ô nhập khi bấm gợi ý, để click vẫn chạy
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () =>
        choosePoint(kind, { name: r.name, lngLat: r.lngLat })
      );
      li.appendChild(btn);
      return li;
    })
  );
  list.hidden = false;
}

function hideList(list) {
  list.hidden = true;
}

// ---------- Điểm đi / điểm đến ----------

function choosePoint(kind, point) {
  state[kind] = point;
  $(kind).value = point.name;
  hideList($(`${kind}Suggest`));
  placeMarker(kind, point.lngLat);
  state.map.easeTo({ center: point.lngLat, zoom: Math.max(state.map.getZoom(), 13) });

  if (state.origin && state.destination) routeNow();
}

function placeMarker(kind, lngLat) {
  state.markers[kind]?.remove();

  const el = document.createElement("div");
  el.className = `pin ${kind === "origin" ? "pin-a" : "pin-b"}`;
  el.textContent = kind === "origin" ? "A" : "B";

  state.markers[kind] = new maplibregl.Marker({ element: el })
    .setLngLat(lngLat)
    .addTo(state.map);
}

// Bấm lên bản đồ: chọn điểm đi trước, sau đó chọn điểm đến
function onMapClick(e) {
  const lngLat = [e.lngLat.lng, e.lngLat.lat];
  const kind = state.origin ? "destination" : "origin";
  const name = `Điểm đã chọn (${lngLat[1].toFixed(5)}, ${lngLat[0].toFixed(5)})`;
  choosePoint(kind, { name, lngLat });
}

function locateMe(asOrigin) {
  if (!navigator.geolocation) {
    toast("Trình duyệt không hỗ trợ định vị");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lngLat = [pos.coords.longitude, pos.coords.latitude];
      if (asOrigin) {
        choosePoint("origin", { name: "Vị trí của tôi", lngLat });
      } else {
        state.map.flyTo({ center: lngLat, zoom: 14 });
      }
    },
    () => toast("Không lấy được vị trí. Hãy cho phép truy cập vị trí."),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

// ---------- Chỉ đường ----------

async function routeNow() {
  const { origin, destination, mode, map } = state;
  if (!state.ready) return toast("Bản đồ đang tải…");
  if (!origin || !destination) return toast("Chọn điểm đi và điểm đến trước");

  const btn = $("routeBtn");
  btn.disabled = true;
  btn.textContent = "Đang tìm đường…";

  try {
    const res = await fetch(ROUTER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locations: [
          { lon: origin.lngLat[0], lat: origin.lngLat[1] },
          { lon: destination.lngLat[0], lat: destination.lngLat[1] },
        ],
        costing: COSTING[mode],
        costing_options: { [COSTING[mode]]: { country_crossing_cost: BORDER_CROSSING_COST } },
        directions_options: { units: "kilometers", language: "vi-VN" },
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.trip) {
      if (String(data.error).includes("max distance limit")) {
        throw new Error(
          mode === "walk"
            ? "Đi bộ chỉ tính được quãng đường dưới 100 km"
            : "Quãng đường quá dài cho phương tiện này"
        );
      }
      throw new Error(data.error || "Không tìm được đường đi");
    }

    const coords = data.trip.legs.flatMap((leg) => decodePolyline6(leg.shape));
    map.getSource("route").setData({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: coords },
        },
      ],
    });

    showResult(data.trip.summary.length, data.trip.summary.time);
    renderSteps(data.trip.legs);
    fitRoute(coords);
  } catch (err) {
    // Tuyến cũ không còn đúng với phương tiện đang chọn, nên xoá đi
    map.getSource("route")?.setData(emptyFC());
    $("result").hidden = true;
    toast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Chỉ đường";
  }
}

// Valhalla trả hình học theo polyline độ chính xác 6 chữ số
function decodePolyline6(str) {
  const coords = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  const readValue = () => {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = str.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };

  while (index < str.length) {
    lat += readValue();
    lng += readValue();
    coords.push([lng / 1e6, lat / 1e6]);
  }
  return coords;
}

// Danh sách bước rẽ của Valhalla; bấm một bước để bay tới điểm đó trên bản đồ
function renderSteps(legs) {
  const items = legs.flatMap((leg) => {
    const points = decodePolyline6(leg.shape);
    return leg.maneuvers.map((m) => ({ ...m, point: points[m.begin_shape_index] }));
  });

  $("steps").replaceChildren(
    ...items.map((step) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";

      const text = document.createElement("span");
      text.className = "step-text";
      text.textContent = step.instruction || step.verbal_pre_transition_instruction || "";

      const dist = document.createElement("span");
      dist.className = "step-dist";
      dist.textContent = formatDistance(step.length);

      btn.append(text, dist);
      btn.addEventListener("click", () => {
        if (step.point) state.map.flyTo({ center: step.point, zoom: 16, duration: 700 });
      });
      li.appendChild(btn);
      return li;
    })
  );

  $("stepsSummary").textContent = `Xem từng bước (${items.length})`;
  $("stepsWrap").open = false;
}

function formatDistance(km) {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1).replace(".", ",")} km`;
}

function showResult(km, seconds) {
  const mins = Math.round(seconds / 60);
  const time = mins < 60 ? `${mins} phút` : `${Math.floor(mins / 60)} giờ ${mins % 60} phút`;
  $("resultDist").textContent = `${km.toFixed(1).replace(".", ",")} km`;
  $("resultTime").textContent = `Khoảng ${time}`;
  $("resultMode").textContent = MODE_LABEL[state.mode];
  $("result").hidden = false;
}

function fitRoute(coords) {
  const bounds = coords.reduce(
    (b, c) => b.extend(c),
    new maplibregl.LngLatBounds(coords[0], coords[0])
  );
  const wide = window.innerWidth > 720;
  state.map.fitBounds(bounds, {
    padding: wide
      ? { top: 80, right: 90, bottom: 80, left: 410 }
      : { top: 330, right: 40, bottom: 60, left: 40 },
    duration: 800,
  });
}

function clearAll() {
  state.origin = null;
  state.destination = null;
  for (const kind of ["origin", "destination"]) {
    $(kind).value = "";
    hideList($(`${kind}Suggest`));
    state.markers[kind]?.remove();
    state.markers[kind] = null;
  }
  state.map?.getSource("route")?.setData(emptyFC());
  $("result").hidden = true;
}

// ---------- Giao diện ----------

let toastTimer = null;
function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 2800);
}

function toggleSatellite(btn) {
  const map = state.map;
  const on = map.getLayoutProperty("satellite", "visibility") !== "visible";
  map.setLayoutProperty("satellite", "visibility", on ? "visible" : "none");
  btn.setAttribute("aria-pressed", String(on));
  btn.setAttribute("aria-label", on ? "Tắt ảnh vệ tinh" : "Bật ảnh vệ tinh");
  btn.title = on ? "Tắt ảnh vệ tinh" : "Ảnh vệ tinh";
}

// Thu gọn bảng tìm kiếm thành một nút nhỏ để bản đồ rộng hơn; bấm lại để mở bảng
function setPanelCollapsed(collapsed) {
  $("panel").hidden = collapsed;
  $("panelOpen").hidden = !collapsed;
  $("panelToggle").setAttribute("aria-expanded", String(!collapsed));
  (collapsed ? $("panelOpen") : $("panelToggle")).focus();
}

function bindUI() {
  bindSearchField("origin");
  bindSearchField("destination");

  $("routeBtn").addEventListener("click", routeNow);
  $("clearBtn").addEventListener("click", clearAll);
  $("useLocation").addEventListener("click", () => locateMe(true));
  $("locate").addEventListener("click", () => locateMe(false));
  $("zoomIn").addEventListener("click", () => state.map.zoomIn());
  $("zoomOut").addEventListener("click", () => state.map.zoomOut());
  $("satellite").addEventListener("click", (e) => toggleSatellite(e.currentTarget));
  $("panelToggle").addEventListener("click", () => setPanelCollapsed(true));
  $("panelOpen").addEventListener("click", () => setPanelCollapsed(false));

  document.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.mode = btn.dataset.mode;
      document.querySelectorAll("[data-mode]").forEach((b) =>
        b.setAttribute("aria-checked", String(b === btn))
      );
      if (state.origin && state.destination) routeNow();
    });
  });
}

init().catch((err) => {
  console.error(err);
  toast(`Không khởi động được bản đồ: ${err.message}`);
});
