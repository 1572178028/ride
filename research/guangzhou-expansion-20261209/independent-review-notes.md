# 主 Agent 独立核查补充（2026-12-09）

> 后续授权：用户已授权本批广州三线及已选六图在既有网站非商用公开展示，并正常提交、合并、推送和制作标签 Release；这取代下文当时仅本地、不发布的范围。五张小红书图片未注明开放许可，未确认获得原作者授权；此前复核事实保留。详见 [验收记录](ACCEPTANCE.md)。

本文件是独立复核记录，不是新授权；本轮仅本地实现、测试，不提交/推送/发布。

## 浏览器实测

- 主 Agent 的 CUA 浏览器宿主不可用，但本机 playwright-cli 可用，版本0.1.25。可复用包路径：`/Users/lgymini/.local/share/nodejs/lib/node_modules/@playwright/cli/node_modules`，包含playwright；Google Chrome安装在标准Applications路径。
- 独立未登录Playwright会话实际打开小红书搜索词“广州 骑行”，先到搜索壳页，随后跳转安全限制，页面文字“当前网络存在风险，请切换可靠网络后重试”，代码300012。没有取得结果；不是站内零结果，也不能据此认定只需登录即可恢复。快照在 `/Users/lgymini/.hermes/cache/scratch/.playwright-cli/page-2026-12-09T03-51-38-847Z.yml`，后续限制页已由snapshot读回。
- 抖音无头会话到验证码中间页；另开用户可见Chrome正常访问同一搜索词“广州生物岛骑行”，显示“登录后即可搜索更多精彩视频”和扫码登录，没有取得搜索结果。快照 `/Users/lgymini/.hermes/cache/scratch/.playwright-cli/page-2026-12-09T03-53-04-326Z.yml`。已通过聊天异步请求用户协助扫码，暂未收到完成信号。用户接手页面会话`ride-human`须保留；不要关闭用户原浏览器或其标签，不要绕登录/验证。

## 已打开原文的独立证据

1. 广州市体育局，2024-11-24，https://tyj.gz.gov.cn/bmzc/xwbd/content/post_9994621.html ：正式发布最美花城骑行线路，含“环生物岛-骑望未来”。可作骑行方向来源，不证明任意一条园内步道或2026到访当天全部开放。
2. 新快报记者走访，2024-08-08，https://ep.ycwb.com/epaper/xkb/html/2024-08/08/content_1503_661193.htm ：大学城骑行道存在、部分路面有坑洼/凸起，应提示路况且不冒称已修复。
3. 黄埔区2025-04-09公示《绿地系统规划2022—2035》，https://www.hp.gov.cn/zwgk/zdjc/content/post_10205364.html ：生物岛环岛绿道属于既有绿道及提升规划。规划不是已建成新增段依据。
4. 广东科学中心公告由广州日报新花城2026-04-09完整转载，https://huacheng.gz-cmc.com/pages/2026/04/09/7f19a3cbcf7741fe8250ec34f50d1f0a.html ：4月10日恢复开馆；自驾由北一、北二、北三门进停车场；正门施工导入西北口。不包含停车现价或向仅骑行游客保证全天取车。科学中心具名车场存在有直接原公告依据，但停车/取车窗口仍入场确认。
5. 黄埔12345，2026-05-12，https://www.hp.gov.cn/hdjl/gz12345zffwrx/algk/content/post_10815880.html ：水墨园单位组织活动申请规则，不能套成普通散客都需预约。
6. 城管局2026-01-05，https://cg.gz.gov.cn/zhzx/qjkb/content/post_10627863.html ：海鸥岛游客中心地块运营仍处探索起步；不含免费停车保证。
7. 石楼交通专班通告原文，广州日报新花城2026-09-28，https://huacheng.gz-cmc.com/pages/2026/09/28/50e784a0109d47f9bb41d3431242723d.html ：适用2026-09-24至10-07；海心村东堤渔人码头—合兴水闸段禁车辆，东堤合兴水闸口往北禁车辆；图例说明机动车流线。当前日期已不在该临时窗口，不能写成永久禁行，也不能当当下畅通证据；若选该段需明确假期可能管控及实际规则，避开无证自行车例外的现行禁行。

## 需继续核实的线索（仅搜索结果，不记已读原文）

- 2026-11政府工作报告涉及继续加快海鸥公路扩建：https://www.panyu.gov.cn/zwgk/zfxxgkml/xxgkml/zfgzbg/content/post_11098871.html 。需核原文与候选几何关系，不能默认所有公路段当前无施工。
- 广东科学中心各旅行站停车计价存在冲突。无运营方现价时，不把1.5元/小时或27元封顶写成已核当前价格；可明确平台参考及入场确认。

当时图片仍须逐图核对与许可登记；当前图库进度见本目录 README。仍不因为目标3张而用景观照、已知不在本线的图片或 AI 造图凑数。

## 开放许可图片候选（主 Agent 已打开来源并下载原图目视）

- 来源：https://commons.wikimedia.org/wiki/File:Aerial_View,_Guangdong_Science_Center_Section,_HEMC_Outer_Loop_West_Road_20250623.jpg
- 标题：大学城外环西路广东科学中心段鸟瞰图；作者Jasonjiang.1998；拍摄2025-06-23；原图4000×3000，CC BY-SA 4.0，需署名、许可链接与变更说明。
- 本地原图 `/Users/lgymini/.hermes/cache/scratch/guangzhou-university-outer-road-candidate.jpg`（8470119 bytes，下载成功且已目视）。画面道路及红色慢行道清晰，左侧科学中心站施工属于历史拍摄状态，不可冒称2026现状。
- 若最终大学城路线经过外环西路科学中心段，可按来源20/地点40/轨迹0/画面20=80的人工关联评分接入，说明无独立GPS拍摄点、非现况核验；若最终路线不经过该段则排除。不得默认给其他路线复用。

## 路网备用入口尝试

主 Agent 实际尝试OSM主站和API子域均收到curl请求HTTP400（未读错误正文，不能确认原因；实现CLI随后以更小范围成功取得数据）；overpass-api.de返回ban错误，Kumi及private.coffee返回OSM数据库Unix_Socket后端错误。所有这些响应均不是有效路网，不能用HTTP200冒充取得数据。

Geofabrik公开目录已核：https://download.geofabrik.de/asia/china/guangdong/ ，列出广东(含港澳)169MB OSM PBF。主Agent正下载 `https://download.geofabrik.de/asia/china/guangdong-latest.osm.pbf` 至 `/Users/lgymini/.hermes/cache/scratch/guangdong-independent.osm.pbf`，尚未确认完整下载前不要读取半文件。此为合法公开OSM分发，可在前述小范围接口不可用时裁切实际研究区域，保持节点、ways和restrictions。Python默认环境尚未发现osmium包，若需要转换/裁切脚本应由Codex CLI实现，并保持原始OSM标签。

备用 PBF 已于本轮完整下载并通过官方MD5核对：`/Users/lgymini/.hermes/cache/scratch/guangdong-independent.osm.pbf`，176742645 bytes，MD5 `760c474f1d54a8243cc7073b43429a7e`，与已下载的官方`.md5`一致。此前临时半文件现已补齐，可以安全用于本地裁切。主Agent还独立运行了新专项测试的RED阶段：4项均按预期因广州正式路线尚未接入而失败；并非基线旧测试回归故障。

## 验收时的路线范围要求

独立路线不应只靠更换ID或地点凑数。若只有约2公里的道路接驳成立，必须在标题、正文和地图说明仅为局部短线，不得称大学城外环/海鸥岛整环；本轮应优先给出有充分依据且有实际骑游价值的三条路线组合，能核清更完整合法道路时不要无故缩到停车场周边。生物岛短环与另两处较长公共道路的组合更符合项目默认的短线/半日骑游覆盖。旧路线全量保留。

浏览器验收脚本当前含 `/private/tmp/ride-*.png` 硬编码，与宿主TMPDIR约定不符。必要调整应由Codex CLI实现为使用已有TMPDIR或本轮research验收目录；主Agent会独立执行同一脚本、查看截图并核对旧几何未变。

## 用户登录后：仅原生 Computer Use 的复查

用户随后明确小红书、抖音均已登录，并要求两平台后续仅通过Computer Use模拟正常操作。主Agent已停止这两平台的Playwright/接口检索，仅在正常Chrome使用原生点击、粘贴搜索词、回车、逐张翻图；未读取或导出Cookie、登录令牌或密码。

小红书：实际搜索“广州大学城 外环 骑行”，打开melo原帖 https://www.xiaohongshu.com/explore/6a366c3d000000001101ac5d ，标题为大学城外环约16.6公里，UI发布日期06-20；逐图目视7张。第4图运动记录明确标2026.06.20与16.62km，路线为小谷围岛外圈；第2/3图37.56km包含岛外接驳，不能混成岛内一圈。第1图为红色双向自行车道；第5/6图主要校门，第7图自拍，不充作道路实拍。没有原GPX或明确转载许可，只保留原帖方向与链接，不转载图片。平台AI回答不作为事实依据。

上段“不转载图片”为当时的处理状态；用户后来明确指定本地非商用参考用途，melo 第 1 图已在该范围内接入，未声称开放许可或作者授权。后续图库进度及其他检索记录以本目录 README 为准。

抖音：正常Chrome搜索“广州 生物岛 骑行”，实际打开Biking up、UI11月29日的图文，作品ID7712724256789908771；描述双岛26.23km并提小洲便桥、北亭/南亭、科学中心与园内推行。属于骑行方向线索，不证明当前每条道路合法或取得原轨迹；文字攻略图片不充作道路实拍。未读取账号资料或凭据。

以上补充表明旧的登录/网络限制记录仅适用于此前独立会话；当前用户登录的正常浏览器路径已可搜索和查看原帖，不再把两平台写成当前不可用。
