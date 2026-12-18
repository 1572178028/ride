import { esc } from "../../shared/dom.js";

// These previews can contain disjoint pieces. A single route polyline would
// invent crossings and an origin, so each directional leg is drawn separately.
function projection(points, x, y, width, height) {
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  const midX = (Math.max(...xs) + Math.min(...xs)) / 2;
  const midY = (Math.max(...ys) + Math.min(...ys)) / 2;
  const factor = Math.cos(midY * Math.PI / 180);
  const scale = Math.min(width / ((Math.max(...xs) - Math.min(...xs)) * factor),
    height / (Math.max(...ys) - Math.min(...ys)));
  const project = ([lng, lat]) => [
    +(x + width/2 + (lng-midX)*factor*scale).toFixed(2),
    +(y + height/2 - (lat-midY)*scale).toFixed(2),
  ];
  return { project, poly: line => line.map(p => project(p).join(",")).join(" "), pixelsPerKm: scale / 111.195 };
}

function badge(x, y, index) {
  return `<g transform="translate(${x} ${y})"><circle r="13" fill="#172b4d" stroke="#fff" stroke-width="2.5"/><text y="5" fill="white" text-anchor="middle" font-size="14" font-weight="600">${index+1}</text></g>`;
}

function legSVG(leg, index, poly, { disconnected, cycleways }) {
  const onCycleway = leg.ways.map(way => cycleways.includes(way));
  const base = disconnected
    ? 'stroke="#566a82" stroke-width="3" stroke-dasharray="6 10"'
    : 'stroke="#be4315" stroke-width="5"';
  let svg = `<polyline data-study-leg="${index}" points="${poly(leg.points)}" ${base}/>`;
  for (let i = 0; i < onCycleway.length; i++) {
    if (!onCycleway[i]) continue;
    const start = i;
    while (onCycleway[i + 1]) i++;
    svg += `<polyline data-cycleway="true" points="${poly(leg.points.slice(start,i+2))}" stroke="#0d6a51" stroke-width="5"/>`;
  }
  return svg;
}

function overviewSVG({ overview, legs }) {
  const { poly } = projection(overview.flatMap(w => w.points), 787, 356, 164, 146);
  return `<text x="752" y="334" font-size="16" font-weight="600">整圈路网概览</text>
    <g fill="none" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">
      ${overview.map(w => `<polyline points="${poly(w.points)}" stroke="${w.pending ? "#b66a1b" : "#8599af"}"/>`).join("")}
      <polyline points="${poly(legs[0].points)}" stroke="#0d6a51" stroke-width="4.5"/>
    </g>
    <text x="752" y="529" fill="#526177" font-size="14">绿色为西南段，棕色为带有</text>
    <text x="752" y="550" fill="#526177" font-size="14">施工或下穿标签的路段</text>`;
}

export function renderStudySVG({ id, area, title, network, stops }) {
  const { legs, roads, shores, overview } = network;
  const { project, poly, pixelsPerKm } = projection(legs.flatMap(l => l.points), 54, 113, 626, 394);
  const split = network.disconnected;
  const scaleKm = pixelsPerKm >= 100 ? 0.5 : 1;
  const legend = split ? "灰色虚线为单行道路走向，绿色为独立自行车道片段"
    : network.cycleways.length ? "绿色为路网标注的自行车道，可能与行人共用" + (legs.some(l => l.ways.some(w => !network.cycleways.includes(w))) ? "。橙色为其余研究路段" : "")
      : "橙色为往返研究路段，接驳与折返条件待核";
  const measure = split ? "两端换向未核实，分段显示" :
    `去程 ${legs[0].km.toFixed(2)} 公里　回程 ${legs[1].km.toFixed(2)} 公里`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="610" viewBox="0 0 1000 610" data-study="${esc(id)}" role="img" aria-label="${esc(title)}路网研究图" font-family="PingFang SC, Noto Sans CJK SC, Microsoft YaHei, sans-serif" fill="#172b4d">
  <title>${esc(title)} · 研究图</title><desc>${esc(legend)}。不提供停车或骑行导航。</desc>
  <rect width="1000" height="610" fill="#eff3f7"/>
  <g stroke-linejoin="round" stroke-linecap="round" fill="none">
    ${shores.map(line => `<polyline points="${poly(line)}" stroke="#8cc4d8" stroke-width="1.7"/>`).join("")}
    ${roads.map(r => `<polyline points="${poly(r.points)}" stroke="#cfdae5" stroke-width="${/^(primary|secondary|tertiary)$/.test(r.kind) ? 3 : 1.5}"/>`).join("")}
    ${legs.map((leg, i) => legSVG(leg, i, poly, network)).join("")}
  </g>
  ${stops.map((s,i) => badge(...project(s.point),i)).join("")}
  <g transform="translate(696 105)"><path d="M-8 21L0 0L8 21L0 16Z" fill="#405773"/><text y="-4" text-anchor="middle" font-size="14">N</text></g>
  <g transform="translate(29 546)"><path d="M0 -6V0H${(pixelsPerKm*scaleKm).toFixed(2)}V-6" stroke="#405773" stroke-width="2" fill="none"/><text y="17" font-size="13">${scaleKm} km</text></g>
  <rect x="732" width="268" height="610" fill="#fff"/>
  <rect width="1000" height="72" fill="#172b4d"/>
  <text x="26" y="45" fill="white" font-size="24" font-weight="600">${esc(title)}</text>
  <text x="972" y="43" fill="white" font-size="17" text-anchor="end">${esc(area)}　路网研究图</text>
  <text x="752" y="108" font-size="17" font-weight="600">沿线位置参考</text>
  ${stops.map((s,i) => badge(765,144+i*36,i) + `<text x="790" y="${150+i*36}" font-size="16">${esc(s.name)}</text>`).join("")}
  ${overview ? overviewSVG(network) : `<path d="M752 326H976" stroke="#d6dee9"/>
  <text x="752" y="363" font-size="17" font-weight="600">研究范围</text>
  <g font-size="15" fill="#526177">
  <text x="752" y="398">${split ? '两幅道路按单行方向分别绘制' : '按道路节点分别计算去程和回程'}</text>
  <text x="752" y="424">${split ? '过街步道不计入自行车道' : '停车接驳与探店绕行未计入'}</text>
  <text x="752" y="466">蓝线为水岸或河道</text>
  <text x="752" y="492">编号仅标记沿线位置</text>
  <text x="752" y="518">不能据此判断可调头或停车</text></g>`}
  <rect x="0" y="575" width="1000" height="35" fill="white"/>
  <text x="22" y="598" font-size="14">${legend}</text>
  <text x="975" y="598" text-anchor="end" font-size="13" fill="#526177">© OpenStreetMap contributors · ODbL</text>
  <rect x="198" y="530" width="503" height="34" rx="6" fill="white" fill-opacity=".96"/>
  <text x="450" y="552" text-anchor="middle" font-size="15">${measure}　·　仅供研究，不能用于导航</text>
</svg>`;
}
