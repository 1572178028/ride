# 广州道路照片补缺核查

> 最新状态：三张新增原图已获授权、已上线并完成[生产核验](DEPLOYMENT.md)。下文保留各阶段的检索与验收历史。

## 第一轮：开放许可来源核查

核查日期 2026-12-09（北京时间）。基线 `d5928b877552ffe6265d06b8d254f7bfc3491bd9`，骑遇 V3.3.39，75 个方案、55 条主线。核查沿用[广州发布记录](../guangzhou-expansion-20261209/DEPLOYMENT.md)中的路线范围及现有照片。

| 目标路线 | 当前图库 | 本轮新增 | 距 3 张还缺 |
| --- | ---: | ---: | ---: |
| 生物岛 · 星岛环路，5.0 km | 2 | 0 | 1 |
| 海鸥岛 · 游客中心北段，1.9 km 往返 | 1 | 0 | 2 |

补图须允许公开转载，画面以实际道路为主，并有证据对应本线且与既有照片视角或路段有区别。出处、地点、行程及画面分别按 20、40、20、20 分计，60 分起收录。文件页仅标岛名时，只能确认片区。机位冲突按淘汰处理，画面未取得时不补猜得分。照片拍摄时间也不用于判断当前路况。

## 生物岛

[Commons 生物岛类别](https://commons.wikimedia.org/wiki/Category:Guangzhou_International_Biotech_Island)正文列出 30 个直属媒体文件和 4 个子类，直属文件按标题全部初筛，其中 6 个直属文件打开了文件说明页。子类按类别名判断优先级，范围为科研中心、官洲站、合景科盛广场、联通饭堂眺望。查看了官洲站和合景科盛广场类别页面，以及饭堂眺望系列的一个索引条目。科研中心和饭堂眺望类别入口在公开网页读取工具中返回不可访问，没有逐项核验子类全部媒体。

| 直属文件或近邻候选 | 已核证据及结论 |
| --- | --- |
| [官洲隧道入口](https://commons.wikimedia.org/wiki/File:Entrance_of_Guanzhou_Tunnel.jpg) | Brücke-Osteuropa，2011-03-28，文件页标示 3328×1872、[CC0](https://creativecommons.org/publicdomain/zero/1.0/)。描述指向市区经生物岛到大学城的隧道，未提供该照片对应星岛环路路段的证据。 |
| [Guangzhou Biotech Island 02.JPG](https://commons.wikimedia.org/wiki/File:Guangzhou_Biotech_Island_02.JPG) | 文件页明确是模型，排除。03–04 的个别文件页未能打开。05–17 仅见分类标题，不能把 02 的模型结论外推至整组。 |
| [20210903-01](https://commons.wikimedia.org/wiki/File:Guangzhou_International_Biotech_Island_20210903-01.jpg) | 分类列出此图，文件页点击及直接打开两次均不可访问，内容与定位待核。 |
| [20210903-02](https://commons.wikimedia.org/wiki/File:Guangzhou_International_Biotech_Island_20210903-02.jpg) | 中少，2021-09-03，文件页标示 4160×3120、[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。文件页描述仅到岛名，未提供相机坐标、环路路段名或行程。网页工具识别[原始链接](https://upload.wikimedia.org/wikipedia/commons/d/de/Guangzhou_International_Biotech_Island_20210903-02.jpg)，但该返回只有链接。终端下载遇 TLS 错误，独立的只读图片工具收到 HTTP 429，未取得可目视的画面。出处 20、地点 10、行程 0，画面未核，即使画面拿满分也只有 50。 |
| [Kwun Island A](https://commons.wikimedia.org/wiki/File:Kwun_Island_A.JPG)、[B](https://commons.wikimedia.org/wiki/File:Kwun_Island_B.JPG)、[C](https://commons.wikimedia.org/wiki/File:Kwun_Island_C.JPG)、[SeoiMakJyun](https://commons.wikimedia.org/wiki/File:SeoiMakJyun.jpg) | 分类有条目，文件页不可访问，只有标题，不判定画面或路段。 |
| WeRide [A](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-A.jpg)、[B](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-B.jpg)、[C](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-C.jpg) | Tim Wu（TimWu007），2023-01-24，[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。文件页主述无人驾驶小巴，分别标示 4013×2676、4032×2688、4013×2676。相机经纬度分别为 [113.369872, 23.070597]、[113.369942, 23.070650]、[113.369897, 23.070800]。用现有 `MAP_DATA.paths['guangzhou-bio-island-road']` 对 172 个线段逐段作局部平面投影，最短距离分别为 261.5、260.5、244.0 米。三处机位均不在星岛环路，也没有取得其拍到星岛环路的证据。C 的图片搜索返回描述为两辆小巴在车位中，属于辅助线索，未当作原图目视。 |
| WeRide [D](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-D.jpg)、[E](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-E.jpg)、[F](https://commons.wikimedia.org/wiki/File:WeRide_Mini_Robobus_in_Guangzhou_International_Biotech_Island_20230124-F.jpg) 及[市民试乘视频](https://commons.wikimedia.org/wiki/File:广州市民试乘无人驾驶小巴_20220109.mpg) | D–F 文件页不通，仅核分类标题，机位未知。视频只核分类标题，无可定位的道路帧，不收录。 |
| [Guangzhou Biology Island.jpg](https://commons.wikimedia.org/wiki/File:Guangzhou_Biology_Island.jpg) | 相邻子类候选，Nrya，2021-09-26，文件页标示 1832×833、CC BY-SA 4.0。文件归入广州天际线及楼宇类别，元数据和说明未给出环路路段或行程。 |
| [联通饭堂眺望 20210903-02](https://commons.wikimedia.org/wiki/File:Views_from_Guangzhou_International_Biotech_Island_Unicom_Corporation_Canteen_20210903-02.jpg) | 中少，2021-09-03。另一个同日文件，说明是自饭堂眺望，未提供本线的道路段定位依据。 |

另以 `星岛环南路`、`星岛环北路`、`Guanzhou road`、`Biotech Island Xingdao` 定向检索 Commons 索引，未发现能核到正式环线上且以道路为主的额外候选。以 23.0672°N、113.3695°E 为中心、半径 1100 米的 Commons 文件地理查询未返回可解析结果。

## 海鸥岛

以 `海鸥岛`、`海鷗島`、`海鸥环岛中路`、`海鸥岛游客`、`Guangzhou Haiou Island`、`Hai'ou Island`、`Hoi Au Island`、`Seagull Island` 与 `Panyu` 等组合定向查 Commons 索引。中文、英文 Commons MediaSearch 入口均不可访问。公开索引的部分结果落在番禺其他道路、海心沙或南沙大桥。番禺大道北[汉溪隧道入口图](https://commons.wikimedia.org/wiki/File:Guangzhou_Panyu_Avenue_N._Hanxi_Tunnel.png)的相机坐标为 23.000969°N、113.342689°E，显著偏离目标路段。[南沙大桥图](https://commons.wikimedia.org/wiki/File:Nansha_Bridge.jpg)来自庆盛站附近，拍的是大桥，路线不走该桥。没有按相似名称把异地岛屿归入海鸥岛。

实际线路起点为 22.9752995°N、113.5187131°E，北侧折返点为 22.9815631°N、113.5153789°E。Commons 地理查询使用近两点中间的 22.978430°N、113.517050°E，文件命名空间，半径 750 米，最多 50 条。网页工具返回不可访问，终端 HTTP/1.1 访问 10 秒未收到响应。主 Agent 另从 22.9784°N、113.5172°E 以 1500 米半径查询，探针记录 curl 28（SSL connection timeout）。两个范围均无有效响应，不能记为返回 0 条。

主 Agent 独立补充：Flickr [海鸥岛—边吃边钓](https://www.flickr.com/photos/56112725@N00/3700816153/)为动物在 2009-06-27 拍摄，页面保留全部权利，也无北段道路证据。主 Agent 使用 [KartaView 公开查询](https://kartaview.org/doc/photos)，生物岛 23.070650°N、113.369942°E、半径 200 米返回 `data=[]`、`hasMoreData=false`。海鸥岛游客中心查询半径 200/300 米先后遇 TLS EOF 和 SSL 超时，无有效响应。以上结果只覆盖所述查询。

## 验证及待核范围

公共文件页、搜索索引和地理查询的可访问性各异。本进程的终端类别 API 请求遇 TLS 错误，公开类别页与主 Agent 留存的 Commons categorymembers 成功响应均列出同样的 30 个直属文件。主 Agent 对 4 个候选页 ID 的 imageinfo 请求返回 curl 28（SSL connection timeout）。终端与只读图片工具均未取得所请求的可目视原图，覆盖候选为中少 20210903-02、WeRide B、Nrya 全景（全景仅用网页工具和只读图片工具打开）。本轮实际目视原图数为 0。未用搜索图注替代目视，未登记原图像素实测或 SHA-256。现有 Chrome、浏览器认证文件、小红书和抖音不在本次实现进程访问范围，平台候选仍待主 Agent 通过获授权的正常浏览器界面核验，并须单独验证转载许可。无现场或实骑核验。

本轮仅新增本记录。图库、许可登记、迁移指纹、地图及几何未变，因无合格图未运行图库生成。`npm test` 实测 101 通过、0 失败。

## 后续：原生浏览器查图与本地接入

2026-12-09，用户明确授权主 Agent 读取现有 Chrome 界面，操作范围限小红书及抖音查图页面。主 Agent 在正常 Chrome 新开的一个小红书任务标签中站内搜索，进入原帖并用原图查看器下载三张 JPEG，逐张目视后关闭任务标签。一次直接打开不含访问参数的链接收到 `300017`，随后从正常站内搜索结果进入。实现进程只读取下载后的本地文件，逐张目视、核验尺寸并原样复制，原下载文件保留。本轮未重新检索抖音或 B 站。

| 路线及原帖 | 页面日期与图序 | 画面、位置证据及评分（出处／地点／行程／画面） |
| --- | --- | --- |
| 生物岛 · 姚一白 [久违的生物岛爽骑](https://www.xiaohongshu.com/explore/6afc2609000000002b033afb) | 编辑于 11-17 广东，第 1/1 张 | 星岛环南路路牌、路面 40 标记、车道箭头和橙白过街铺装清晰，与原有白天行进和夜间路口视角有区别。具体路口及相机位置未独立核实，无 GPX。20／35／0／20，共 75。 |
| 海鸥岛 · tan90 [广州海鸥岛](https://www.xiaohongshu.com/explore/6af9b7990000000016030b58) | 11-15 广东，第 1/6 张 | 带黄虚线、堤墙和树列的临江直道。作者记录海鸥岛骑行，称未骑完整岛，无 GPX 或图位。本站游客中心北段是否共线待核。20／10／10／20，共 60。 |
| 海鸥岛 · 爱自然的走走 [周末去海鸥岛骑一圈追风吧！租车放最后一张](https://www.xiaohongshu.com/explore/6a899292000000002603b65e) | 编辑于 08-23，第 3/18 张 | 树荫下带黄虚线、竹篱和四轮车的弯道，视角区别于 tan90 的直道及原有红色侧带照片。原帖记录约 30 多公里整岛骑行，提及游客中心和渔人码头，且曾绕行或返回拍照。无 GPX 或图位，本站北段是否共线待核。此文件为 Live 原图的静态 JPEG。20／10／10／20，共 60。 |

三帖页面均未显示年份，拍摄日期未知。照片不证明当前路况，图中车辆、停车和现场标识未用于变更停车或准入判断。三张原图均为 1080×1440，下载文件和接入文件逐一核对字节数及 SHA-256，完整记录在[照片登记](../photo-licenses.json)。本地副本如下。

| JPEG | 字节数 | SHA-256 |
| --- | ---: | --- |
| [星岛环南路过街处](../../assets/photos/guangzhou-bio-yaoyibai-xingdao-south-road.jpg) | 688525 | `9c1deff0b03616048ececfce066a506d53d1276cdb852a4d7a47ab5af3ba31a6` |
| [海鸥岛临江直道](../../assets/photos/guangzhou-haiou-tan90-riverside-road.jpg) | 488742 | `e8903dc1efc765d6ef54b69032d2741ca04a1943fcc6341303ba5707711b7969` |
| [海鸥岛树荫弯道](../../assets/photos/guangzhou-haiou-zouzou-shaded-curve.jpg) | 722185 | `aa7ab78fd1240cd5ea41177828e573677c0419c7509415dbd16747dd0da37ec5` |

实际搜索词为“海鸥岛 游客中心 骑行”“海鸥环岛中路 骑行”“生物岛 星岛环路 骑行”。仅核原帖，未采信站内搜索的 AI 摘要。其余已查看的图处理如下。

- tan90 帖查看第 1–4 张，第 2–4 张是同一道路的近似角度或 Live 画面，未重复计入，第 5–6 张未核。
- 爱自然的走走帖查看第 1–3 张，第 1 张为带文案的广场／自行车海报，第 2 张为自行车摆拍，未收录，第 4–18 张未核。原图下载时关闭 Chrome 多文件提示，只取得该 JPEG，未收录 Live 视频。
- 咚咚咚[《海鸥岛骑行》](https://www.xiaohongshu.com/explore/6975f2c80000000022039873)页面显示 01-25，年份未注明。两张图均为 30 公里运动地图，无法作为北段道路实拍。
- 拓海本hai[《生物岛南边路上有大坑。。。小心⚠️》](https://www.xiaohongshu.com/explore/6ae58848000000000e00cc37)页面显示 10-31，年份未注明。实际查看全部 6 张，分别为车与河边／桥景及运动数据、碧道牌与河景、河堤台阶与河景、桥上摆拍、车架特写及人像，均未收录。正文包含大学城接驳，未用其推定照片机位或现场状况。

本地图库新增生物岛 1 张、海鸥岛 2 张，两条线均为 3/3，照片数量缺口归零。该阶段三张图登记为 `local-reference-only`，仅供本地非商用核验，当时尚未获公开发布授权。此前六张的授权及许可范围维持原记录。上述本地状态和浏览器结果见[独立验收](ACCEPTANCE.md)。

现有生成器完成照片接入。用冻结的基线逐项比对后，仅更新 `ROUTES` 与照片总数对应的 `ROUTE_METADATA` 指纹。75 方案、55 主线、V3.3.39 和既有标签引用一致，258 个既有资源及生成数据文件的 SHA-256 一致。根路径及 `/ride/` 浏览器回归由主 Agent 独立执行。

## 最新授权及发布准备

在本地独立验收后，用户明确回复“同意发布这三张”，授权上表三张 JPEG 在[骑遇既有站](https://ride-b00.pages.dev/)非商用公开展示。三张均登记为 `user-authorized-public-noncommercial-reference`。照片版权属于原作者，未注明开放许可，未确认获得原作者授权。图片来源、评分、机位边界和「照片不证明当前路况」说明继续随图展示。

本次使用现有照片生成器，仅更新三条照片登记的 `publicationStatus`、`usageScope`、`relation`，并同步两条目标路线内对应照片。三张 JPEG 与其余原资源散列一致，旧登记逐条一致。目录中广州三线图库各 3 张，去重照片 73 张，维持 75 方案、55 主线、V3.3.39。迁移记录只更新 `ROUTES` 指纹。

本轮交付为发布准备文件。授权文案变更后仍待主 Agent 独立复验根路径和 `/ride/`、提交推送并核验生产。原版本标签沿用既有引用，生产结果在本轮记录补记。
