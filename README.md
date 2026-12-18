# 骑遇 · Ride Atlas

**2026-12-17 · 仅供本地研究预览。** 待核实路线库补入 7 张参考图，其中 6 张计入路段目标，成都 1 张仅供整圈研究，六地路段仍缺 12 张。正式图库仍为 76 张。[逐图出处和使用范围](research/six-regions-20261216/README.md#本地研究照片)

**请勿直接发布当前工作树。** 这 7 张图版权归原作者，未确认开放转载许可，未获公开发布授权。站点直接托管仓库根目录，登记状态不会阻止访问静态文件。

**2026-12-16 · 本地研究更新。** “待核实路线库”增至 13 个方向。可按城市查看武汉东湖、大理洱海、厦门环岛路、桂林阳朔、成都环城和苏州东山的道路研究图、停车候选、资料出处和具体缺口。六地尚未证实全程免费停车与合法接驳，正式目录和版本保持不变。[六地路网、核查范围及重建步骤](research/six-regions-20261216/README.md)

自驾带车，选择注明费用与开放条件的停车点，再换上自行车。V3.6.42 已上线，新增汕头礐石南滨、潮州韩江东岸和揭阳榕江北河南岸三条主线。线上目录共 78 种道路方案、58 条主线、54 个片区和 10 个城市组。[潮汕路线与来源](research/chaoshan-expansion-20261210/README.md)

用户已明确接受潮州原水泥厂停车场与揭阳古城地面停车场的收费安排，并在知悉本批合格道路照片为 0/9 后授权发布三条路线。当前价格、实际出入口与取车窗口仍须入场确认。[独立验收与发布授权](research/chaoshan-expansion-20261210/ACCEPTANCE.md)

道路照片补查覆盖部分哔哩哔哩公开网页索引、通用网页查询和 Wikimedia Commons 文件页。目前 9 张目标照片中有 0 张通过路段与使用权限核对。小红书、抖音的站内查询受浏览器界面限制，哔哩哔哩站内和 Google 全量检索也未完成。[照片查询范围与排除理由](research/chaoshan-expansion-20261210/README.md#骑行平台和照片)

V3.6.42 在生产主站完成 1440px 桌面和 390px 手机浏览器回归。GitHub Pages 镜像部署任务成功，本机访问超时，镜像页面交互未核验。源仓库的 `main` 推送会触发既有 Cloudflare Pages 部署。[生产主站](https://ride-b00.pages.dev/) · [源仓库](https://github.com/1572178028/ride) · [正式 Release](https://github.com/1572178028/ride/releases/tag/v3.6.42) · [发布提交](https://github.com/1572178028/ride/commit/d38363a2f99faa9c2f47a20317727d6f759ca63e) · [本版部署与核验](research/chaoshan-expansion-20261210/DEPLOYMENT.md)

V3.3.39 的广州线路发布及生产验收见[广州部署记录](research/guangzhou-expansion-20261209/DEPLOYMENT.md)。

**2026-12-12 · V3.6.42 同版补图。** 38 号绍兴东湖外围短线补齐 3/3 张敬宾路参考图，均截自[红玫瑰的抖音视频](https://www.douyin.com/video/7560621740272291130)。全站道路图库去重后为 76 张，覆盖 45 个方案、31 条主线。具体机位待核，画面不代表当前路况。版权归原作者，未声明开放许可。用户授权本站非商用公开展示，不代表已获原作者转载许可。[来源、评分与使用范围](research/eastlake-douyin-20261212/README.md)

原生HTML/CSS/JavaScript ES Modules，无框架、无运行时第三方依赖、无需打包；支持GitHub Pages项目子路径。

## 本地运行

需要Python 3；开发与数据检查使用Node.js 22.13或更高版本。

```sh
npm run dev
# 打开 http://127.0.0.1:3000
npm test
```

浏览器检查需要本机可用的Playwright和Chrome/Chromium，可用NODE_PATH指定已有包目录，CHROME_EXECUTABLE_PATH指定浏览器：

```sh
npm run test:browser
RIDE_TEST_BASE_PATH=/ride npm run test:browser
```

页面通过HTTP打开；ES Modules不支持直接以file://打开。

路线详情提供 iPhone 百度完整骑行路程查看。往返方案有全程、去程、返程，闭合环线提供全程，关键点备用收在折叠帮助内。百度根据这些途经点重新规划。各线真机验证范围和贺公堤单行接驳调整见[接入记录](research/all-route-baidu-navigation-20261026.md)。

## 目录与职责

```text
src/
  main.js                应用入口
  app.js                 页面状态协调与事件接线
  features/              路线、筛选、收藏、地图、照片、研究区
  domain/                纯业务判断与统计
  shared/                DOM、导航、坐标、提示等共享能力
  data/
    index.js             页面、测试和工具共用的数据入口
    routes/              按地区维护的当前正式路线
    candidates/          待核查方向及研究地图
    photos/              保留的历史图片索引
    generated/           地图背景、路径与道路核验元数据
  styles/                tokens与应用样式
assets/                  地图SVG/PNG、照片、favicon
scripts/                 数据与地图生成工具
tests/                   数据、架构和浏览器回归
research/                来源、路网快照、调研记录
docs/                    架构、资料说明、交接与历史记录
```

[路线维护说明](docs/architecture/route-maintenance.md)是当前接入指南；[结构设计](docs/architecture/2026-10-21-structure.md)说明本轮决策；[重构验证](docs/architecture/verification-2026-10-21.md)记录实际检查。视觉与公共交互分别见[DESIGN.md](DESIGN.md)、[UX-CONTRACT.md](UX-CONTRACT.md)。

## 数据与地图维护

新增或修订路线直接维护对应地区的最终记录，不再叠加updates脚本。来源与日期保留在[资料说明](docs/data-notes.md)及research；费用分免费条件、收费参考、待确认，研究方向单列。地图使用WGS84，导航按现有转换使用GCJ-02；规划路线不是实骑轨迹。

只运行目标区域对应的Python几何生成器，再统一导出：

```sh
python3 scripts/build-eastlake-route.py
npm run maps:generate
npm run maps:export
npm run photos:generate
npm test
```

PNG导出需要sharp；Python替代入口scripts/export-maps.py需要Playwright。几何、照片重建的所有权与限制见路线维护说明。新增省份、城市或独立路线时，仍按已有版本规则更新version.json及CHANGELOG；本轮纯结构重构不增加路线，不改变版本号。

## 接续与历史

[项目交接](docs/PROJECT_HANDOFF.md)、[历史过程](docs/history/TASK_PROGRESS.md)、[迁移前README](docs/history/README-before-modules.md)、[会话归档](docs/conversation-archive-2026-10-21.md)。历史记录中的旧文件名、数量和加载顺序仅反映当时状态，当前维护以本README及src/data/index.js为准。

地图数据 © OpenStreetMap contributors，ODbL；照片逐条保留出处、作者、许可与关联范围。

广州三条路线按公开路网独立规划，分别为 5.0、14.7 和 1.9 公里。大学城与海鸥岛方案均为往返。停车场分别为收费、收费和费用待确认，入口与取车窗口待核。广州补图发布时，生物岛、大学城和海鸥岛图库各 3 张，全站去重照片共 73 张。生物岛新图的具体机位待核，大学城两张完整外环参考图是否位于本站西南段待核，海鸥岛三张整岛参考图与本站北段是否共线待核。

大学城航拍采用 CC BY-SA 4.0。广州图库中的八张小红书原图版权属于原作者，未注明开放许可，用户授权本站非商用公开展示，未确认获得原作者授权。照片不证明当前路况。本次新增三图已上线并完成[生产核验](research/guangzhou-photo-gap-20261209/DEPLOYMENT.md)。详见[广州证据与路网记录](research/guangzhou-expansion-20261209/README.md)及[本轮补图记录](research/guangzhou-photo-gap-20261209/README.md)。

千岛湖的秀水、排岭半岛、上江埠、东北湖区统一在一个区域入口切换，按钮同时显示名称和距离。各方案的停车、照片、地图与导航独立展示，列表卡片按区域集中呈现。

湖州新增西山漾、龙山川步、妙新线、下渚湖西侧、南浔城区、余村北侧与太湖滨湖辅道七种道路方案。余村在原区域切换，太湖长线与夹浦两方案集中展示；原平台完整轨迹及绿道延伸的缺口保留在各线路详情。见[本批道路范围与来源](research/huzhou-expansion-20261027.md)。

嘉兴新增湘家荡、秀湖、王江泾、新塍塘、乌镇、凤凰湖、鹃湖、大云、西塘、南北湖、观海园、平湖东湖和乍浦13条道路主线，均带地图与百度全程/适用的去返程查看；园内完整绿道和平台原线的缺口另列。见[本批道路及平台检索记录](research/jiaxing-expansion-20261027/README.md)。扩线技能已纳入骑行APP公开检索与去重流程。

千岛湖补入中心湖区植物园外侧短线7.6km、秀水广场至上江埠34.2km两种完整往返方案；与原上江埠同属一条主线，版本及主线数不变。短线到植物园停车入口外侧，不骑入园内。见[本轮道路及原帖差异](research/qiandao-center-20261030/README.md)。

新增中心与西南湖区157.0km顺时针环线，经过安阳、大墅、下姜外围、汾口、姜家、界首；含1.58km集贤路普通道路接驳和1.43km大桥桥侧推行，不是全程专用绿道。见[百公里环湖来源与道路范围](research/qiandao-loop-20261030/README.md)。
