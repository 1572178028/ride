# V3.6.42 潮汕三线发布与生产核验

2026-12-10，汕头礐石南滨道路环线 9.1 km、潮州韩江东岸至北溪路往返 7.2 km、揭阳临江南路与进贤门大道环线 9.1 km 已上线。发布提交 `d38363a2f99faa9c2f47a20317727d6f759ca63e` 已推送至 `main`，开发分支 `codex/chaoshan-v3.6.42` 和标签 `v3.6.42` 均已推送。旧标签 `v3.3.39` 保持原位。[生产主站](https://ride-b00.pages.dev/) · [发布提交](https://github.com/1572178028/ride/commit/d38363a2f99faa9c2f47a20317727d6f759ca63e) · [正式 Release](https://github.com/1572178028/ride/releases/tag/v3.6.42)

Cloudflare Pages、GitHub Pages 及 Release 自动任务均返回 `success`。正式 Release `V 3.6.42` 于 2026-12-10 09:02:08 UTC 发布，`isDraft=false`，`isPrerelease=false`。此记录对应首发提交，文档回填所触发的 Release 正文同步待后续核验。[首发检查结果](publication/initial-check-runs.json) · [GitHub Pages 部署任务](publication/initial-github-pages.json) · [首发 Release 读回](publication/initial-release.json)

## Cloudflare 生产主站

| 核验项目 | 结果 |
| --- | --- |
| 合并后数据测试 | 105 项通过，0 项失败。[测试日志](publication/merged-test.log) |
| 完整浏览器回归 | 78 种方案，1440px 桌面与 390px 手机，`errors=[]`，退出码 0。三条新线地图、PNG 下载、停车费用筛选和百度导航均通过。[机器记录](publication/production-verification.json) · [最终诊断日志](publication/production-diagnostic.log) |
| 运行资源 | 107 个资源散列全部相符，包括 104 个已核对的 HTML、JS、版本文件、图标与新地图等资源，以及 3 份 CSS。[104 个资源的散列](publication/production-cloudflare-assets.json) · [3 份样式的校验结果](publication/production-css-assets.json) |
| 输入冻结 | 核验前后 421 个冻结输入均未变化。[冻结输入清单](publication/input-sha256.json) · [机器记录](publication/production-verification.json) |
| 生产地图 | 桌面与手机共保存 6 张截图，主 Agent 逐张查看了汕头、潮州、揭阳 3 张生产手机地图。[生产截图](publication/screenshots/) |

### 回归尝试记录

1. 首次回归时更新仍在传播，页面读到旧目录的 51 张片区卡片，新目录预期 54 张，卡片数断言失败。[首次运行日志](publication/production-cloudflare.log)
2. 接下来两次完整回归均在固定等待 200ms 的键盘滚动检查失败。独立键盘探针确认列表获得焦点后可以滚动。[重试日志](publication/production-cloudflare-retry.log) · [再次运行日志](publication/production-cloudflare-final.log) · [键盘探针](publication/production-keyboard-probe.json)
3. 通过的完整回归在临时验收副本中运行。该副本使用生产 URL，在键盘断言前后增加只读焦点测量，全部原有断言原样执行。诊断中列表保持焦点，`scrollTop` 从 0 到 40。产品和仓库测试代码均未改动。[通过运行的诊断日志](publication/production-diagnostic.log)

## GitHub Pages 镜像

镜像的构建和部署任务均成功。本机浏览器导航超时，TLS/SSL 访问超时，HTTP/1.1 和网页读取复核也未取得页面，机器记录为 `browserVerified=false`。此前 `/ride/` 交互通过的是本地项目子路径。镜像页面及交互仍未核验。[镜像地址](https://1572178028.github.io/ride/) · [部署任务](publication/initial-github-pages.json) · [浏览器导航日志](publication/production-github-pages.log) · [机器记录](publication/production-verification.json)

## 保留的使用限制

- 三条路线按白天普通道路混行规划，未实骑，未在 iPhone 百度 App 验证调起或最终算路。网页导航核验覆盖链接及参数。
- 汕头停车的免费公开依据为政府答复。潮州收费为公示参考，揭阳按历史收费依据分类。现价、实际入口、取车窗口、合法过街接驳及场内推行距离仍需到场确认。主线里程不含未知接驳距离或餐饮绕行。
- 汕头海面及岸线未完整绘出，底图仅保留已核对的闭合水面。餐厅和咖啡为具名参考，营业和入场条件未核实，汕头及揭阳的咖啡缺口仍在。
- 合格道路照片为 0/9，每条待补 3 张。小红书和抖音未完成站内检索，哔哩哔哩站内及 Google 全量检索也未完成。行者动态结果和 Strava 目标区域交互地图未取得。[照片与平台检索范围](README.md#骑行平台和照片)
