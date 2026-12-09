# V3.3.39 生产部署与核验

核验时间：2026-12-09T21:50:12.005966+08:00。生产地址：[骑遇](https://ride-b00.pages.dev/)，源仓库：[1572178028/ride](https://github.com/1572178028/ride)。Cloudflare 项目为 `ride`，不是统一静态发布中心的子站。正常推送 `main` 已实际触发 Cloudflare Pages 生产部署；开发分支的预览构建不能代替生产核验。

## 已确认结果

- 正式版本与标签：`v3.3.39`，标签保持在已验收功能提交 `b2527bc8062d1b9643ed15df277f3b622240fa25`，未移动。
- 本次核验时的生产维护提交：`134df9e9aade7cf362c9d4bae56600bcb60f41dc`；其差异仅为 Release 说明所需维护段，不改运行内容。
- [Cloudflare 生产对应提交](https://github.com/1572178028/ride/commit/134df9e9aade7cf362c9d4bae56600bcb60f41dc)：Cloudflare Pages 检查 `success`，部署 ID `ba4b85a0-cd78-40ff-bfa4-67d4ed6bb4a2`。
- [GitHub Pages 构建及部署](https://github.com/1572178028/ride/actions/runs/48315412133)：`success`。
- [自动 Release](https://github.com/1572178028/ride/actions/runs/48315412516)：`success`；[正式版本页](https://github.com/1572178028/ride/releases/tag/v3.3.39) 标题 `V 3.3.39`、`isDraft=false`。
- 生产域名原始 `/version.json` 实际返回 `3.3.39`、`status=release`，不是仅检查预览域名或 HTTP 200。
- [最终本地测试](publication-20261209/npm-test.log)：101 项通过，0 失败；[根路径](publication-20261209/root.log)与 [/ride/ 子路径](publication-20261209/subpath.log)均覆盖 75 方案、1440px 桌面及 390px 手机，errors=[]。
- [生产资源内容核验](publication-20261209/production-assets.json)：27 个页面、模块、样式、广州地图及六张原图的 SHA-256 与冻结验收文件完全一致。常规 Python/curl 读取曾遇客户端 403、规范路径重定向及大地图超时，未据此伪称核验通过；最终使用已正常加载站点的真实浏览器读取公开资源并完成全部散列比对。
- 在真实生产页面选择广州，三张卡片分别为生物岛 5.0 km 环线、大学城西南外环 14.7 km 往返、海鸥岛北段 1.9 km 往返；图库分别为 2、3、1 张。
- 生产页逐条验证 1440px 和 390px 的地图、导航城市、六张照片放大及原始出处，无页面、资源或横向溢出错误；截图已目视。
- 生产搜索“大学城”返回 1 张卡片；隔离浏览器收藏海鸥岛后刷新仍为 1，收藏筛选正常，测试后恢复为 0，未修改用户原浏览器数据。
- 在独立测试页阻塞入口模块后先选择广州、输入“大学城”，放行模块后城市、搜索词及唯一大学城结果均保留。

## 故障修复与后续入口

首轮浏览器验收发现图注插词打断原断言，以及懒加载图片直接 decode 的无界等待；已由独立 Codex CLI 恢复原证据句并增加有界图片加载等待，保留原有尺寸、作者与关系断言，完整复验通过。

首轮自动 Release 的 101 项测试已通过，但新版本说明缺少既有 `scripts/lib/release-notes.cjs` 要求的 `ride-atlas:code-update:start/end` 标记，导致说明生成失败。仅补齐说明维护段并推送后，原自动发布流程成功，不改流程或移动标签。后续新版本说明也应包含该段，并先用真实说明调用 composeReleaseNotes 验证。

本记录对应已经完成的生产观察。随后提交本核验记录与状态文案时不改变网页运行文件；版本标签和道路几何不变。生物岛仍缺 1 张、海鸥岛仍缺 2 张照片，具体机位及停车、通行现场条件待核；未实骑、未做电话或百度 App 真机验证。
