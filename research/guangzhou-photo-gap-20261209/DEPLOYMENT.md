# 广州三图生产发布与核验

核验时间：2026-12-09T15:48:23.148Z。生产站：[骑遇](https://ride-b00.pages.dev/)。代码提交：[de7b98a](https://github.com/1572178028/ride/commit/de7b98a1119908ae210f52b7ac7dab7a8826e88f)。

## 已实际确认

- 用户明确回复“同意发布这三张”，新增三图已在既有网站非商用公开展示。
- 生产页 1440px 桌面和 390px 手机均实际选择生物岛、大学城、海鸥岛，图库为 3/3/3；地图正常，没有横向溢出。
- 新三图在两种视口逐张放大并解码，1080×1440 尺寸、作者、原始出处及公开授权文案符合验收版，原作者版权、75/60/60 评分及机位待核说明保留。手机截图已目视。
- [生产浏览器核验](publication/production-verification.json)：9 个页面、模块、登记及图片资源的 SHA-256 与本地文件一致，errors=[]；[执行日志](publication/production-browser.log)退出0。
- [三张JPEG独立HTTP核验](publication/production-http-assets.json)：均返回200，字节数及SHA-256与原件一致。
- [Cloudflare Pages](https://dash.cloudflare.com/?to=/c58356d8dae8ae44ac8202227c64db61/pages/view/ride/29387b30-f2ad-4a28-88da-d887f2675393)、[GitHub Pages](https://github.com/1572178028/ride/actions/runs/48338467218)、[Release维护流程](https://github.com/1572178028/ride/actions/runs/48338470764)均已读回success。
- [本地公开授权版本复验](ACCEPTANCE.md)：101项测试通过，根路径与/ride/均覆盖75方案、1440/390视口，errors=[]，414个冻结输入前后相同。

首轮推送因Git未取得凭据失败，确认远端未变后使用命令级gh凭据助手重试成功，未改长期配置。首次生产探针在单张图片加载时超时；该文件HTTP返回200，改用既有回归的具体图片句柄等待后，六次放大及全部散列比对通过，未放宽尺寸、作者、来源或散列断言。

## 范围

V3.3.39、75方案、55主线不变，去重照片数73。原v3.3.39标签仍指向b2527bc8062d1b9643ed15df277f3b622240fa25，未移动。生物岛具体路口/机位未独立核定；海鸥岛三张为整岛道路参考，是否对应本站北段待核。未实骑或做百度App真机核验，不把照片当作当前道路状态或作者许可证明。

随后仅同步本记录与发布状态文案，不改已验收的网页运行文件。
