# 1.5.0 逐小时预览、动态天空与详情横滑（2026-12-27）

[版本说明](releases/1.5.0.md) · [GitHub Release](https://github.com/super-crystal/KnowWeather/releases/tag/v1.5.0) · [发布记录](releases/manifest.json)

版本代码 16。主页和两种桌面卡片按各自位置使用相同的自动选源规则。中国地区自动使用 ECMWF IFS，仍可手动选择 CMA。原生请求和 WebView 的 User-Agent 从已安装应用的版本号读取。

首页保留原有布局。点选逐小时时段可预览天气，系统返回键可退出，预览不会覆盖实况缓存和桌面卡片。天空随所在地的日出日落、云量、风和降水量变化。切换中再次选时段，动画从当前画面继续。上滑后可点顶部天气摘要回到页首，详情页支持横滑切换分类。

15 项定向测试通过，其中包括 45 组原生与网页选源对照。Android 16 模拟器已从原签名 1.4.5 覆盖升级，验证了版本标识、两种卡片的视图和天气来源、逐小时预览与系统返回。使用 60 Hz、主机 GPU 加速的模拟器，在未录屏的北京晴天首页各滑动十轮，系统卡顿帧从 42/1265 变为 35/1272，各轮 P95 的中位数均为 38 ms。样本仅代表本次模拟器负载，未进行实体手机、厂商桌面和全量回归验证。

原签名安装包 `KnowWeather-1.5.0.apk` 为 1,314,211 字节，SHA256 为 `4A52D3C69C5660E60232586BB5E7123B9DFE89EA41ED70E1862DBE198CB96D0B`。独立解压源码重新构建，排除签名目录后，全部 46 个文件均与安装包一致。

2026-12-27 已在 GitHub 正式发布。注释标签 [`v1.5.0`](https://github.com/super-crystal/KnowWeather/tree/v1.5.0) 指向[发布提交 `cf0f7c4`](https://github.com/super-crystal/KnowWeather/commit/cf0f7c4ce79a0d556a6503b7248b1fbb39c8dc27)。发布时已确认该版本为 Latest，Release 正文与仓库版本说明一致。[安装包](https://github.com/super-crystal/KnowWeather/releases/download/v1.5.0/KnowWeather-1.5.0.apk)与 [SHA256SUMS.txt](https://github.com/super-crystal/KnowWeather/releases/download/v1.5.0/SHA256SUMS.txt) 均已上传，匿名下载后逐字节核对通过。

# 1.4.5 雨雪量平滑过渡（2026-11-04）

当前版本1.4.5/code15。雨滴长度/粗细/落速、雪花大小及雨雪密度在1.6秒内平滑过渡；粒子以透明度渐入渐出。中途更新从当前显示值继续，相同目标不重复启动。累计雨滴行程避免调速导致坐标跳变。暂停时过渡同步暂停，减少动态效果时直接显示目标。

仅本次7项新增测试通过；Edge 390×844下分别验证雨和雪更新瞬间画面像素一致、过渡途中滚动保持active、密度存在中间透明度、终点达到目标。未跑旧套件或进行手机实测。证据在本机output/smooth-precipitation-browser.json。1.4.5已发布：[GitHub Release](https://github.com/super-crystal/KnowWeather/releases/tag/v1.4.5)。标签指向0c13f3f6d6833aeaaab4bd68622e92179816f20e；APK1,301,714字节，SHA256 `E634333A2FA34514E2BB35D98FB20D00E3D01AAA77FD65A5B5FD8BABB99A517A`。APK与校验文件均uploaded，大小/摘要回读一致。两个约定邮箱均已发送仅GitHub链接邮件，接口SENT。

以下为历史记录。

# 1.4.4 降雪量动画与非商业许可（2026-11-04）

当前开发版本1.4.4 / code14：请求当前snowfall（cm），按降雪量调整雪花大小与密度，缺失时参考总降水量、再参考天气类型。滑动期间动画保持连续。仅新增3项雪动画测试、Edge移动视口雪景滚动/截图验证，以及新snowfall字段的ECMWF/CMA真实请求，均通过。未运行旧套件或手机实测。

用户要求GitHub仓库公开，原创代码采用PolyForm Noncommercial 1.0.0（非商业源码可用许可，不是OSI开源许可），第三方例外见THIRD_PARTY_NOTICES.md。历史可达对象385个、文本blob198个，未命中敏感文件名或常见密钥模式，非绝对安全保证。仓库已改为public，匿名GitHub API读取确认private=false、visibility=public。1.4.4标签835657e5326370d0369f53aa74b25d1da11f958e；Release https://github.com/super-crystal/KnowWeather/releases/tag/v1.4.4 已上传APK与SHA256SUMS，状态/大小/摘要回读一致。APK 1,301,633字节，SHA256 `761E1B1700CE21A6C70953B4BAB3EBF5D0D727842390C6A77228BF12F875277E`。邮件结果见本机工作记录。

# 1.4.3 雨势动画与滚动修复（2026-11-04）

当前源码与正式构建版本为 **1.4.3 / versionCode 13**。移除滚动时主动暂停天空动画的逻辑；按当前降水量调整雨滴长度、粗细、密度及落速，数据缺失时参考天气代码。保留后台、弹窗及减少动态效果暂停。

仅测试本次修改：新增3项雨动画测试通过；Edge 390×844移动视口连续上下滚动120次，8个采样点均active且帧计数持续增加，小雨/大雨截图目视确认差异。未运行旧测试套件；未进行Android手机实测，不作手机帧率结论。

交付新约定：邮件仅附GitHub Release链接，仍发至本机记录中的两个邮箱；不再上传Google Drive。1.4.3已发布：[GitHub Release](https://github.com/super-crystal/KnowWeather/releases/tag/v1.4.3)。标签指向e27eb53c5eb3b4a38b2ac56dea84063c9e30a0bf；APK为1,297,398字节，SHA256 `970118D6B15D3133B0DB4CC9DA7108F1449AEB578A585134342F25766A254D24`。APK和校验文件的uploaded状态、大小及摘要已回读一致。两个约定邮箱均已发送仅含GitHub链接的邮件，发送接口确认SENT。

以下为历史版本记录。

# 1.4.2 空气质量多数据源（2026-10-28）

## 测试约定（用户于2026-10-28确认）

测试仅针对本次新增或修改的代码，避免不必要的测试。原有代码及既有测试套件仅在用户明确要求时运行；不得自行扩展为全量回归或重复测试。纯文档修改只核对文档内容，不运行应用测试。

当前源码与正式签名构建为 **1.4.2 / versionCode 12**。首页及空气质量详情底部可切换 CAMS、WAQI、OpenWeather、香港环保署；个人密钥本机配置，资料按来源展示标准、单位、时间和署名。

39项检查及Edge移动视口交互通过；CAMS、香港18站真实接口通过；WAQI/OpenWeather使用模拟响应验证，尚无个人密钥实测。APK签名校验通过，摘要见发布清单。未进行安卓实体设备运行测试。[版本说明](releases/1.4.2.md)及[来源文档](空气质量数据源.md)。

1.4.2已发布至私有GitHub：[v1.4.2](https://github.com/super-crystal/KnowWeather/releases/tag/v1.4.2)。标签指向99a266d8f680e6ae603d4de709715423a5e0190f；签名APK 1,297,398字节，SHA256 `189D889F2188B2AB3E89BDF415EEFA0A0CC19ADE75FC2E252DAB8F14490127A4`。APK及SHA256SUMS.txt均已回读确认uploaded、大小和摘要一致。

以下为1.4.1基线及Git迁移记录。

# 项目续作入口

当前已发布版本：**1.4.1 / versionCode 11**，标签`v1.4.1`。本地Git已导入11个核验过的历史快照；早期原生源码的缺失情况在每个标签和`docs/version-import.json`中明确记录。

当前版33项检查通过。多云、阴雨、夜云和暮光使用用户提供APK云层法线数据着色得到的4张WebP，来源和生成方式见`research/cloud-assets.json`、`research/shade-clouds.py`及`docs/1.4.1-云层与反编译分析.md`。

后续优先读本文件、`docs/Git版本管理.md`和实际待修改版本说明，再按需读源码。应用入口`web-src/app.js`；动态天空`sky.mjs`、`sky-model.mjs`；原生入口及桌面卡片`src/cn/weatherly/app/`；测试文件位于仓库根目录。

开发记录写在本机`工作记录.md`（不上传），重要的项目状态同步到本文件。不要重新扫描完整聊天、原APK或全部历史版本。密钥单独保存；不提交`.signing/`。既有版本标签和发布包保持不变，后续用新提交及新标签发布。

用户已确认后续新版默认完整交付：完成修改与验证，更新版本说明/发布清单/工作记录，提交推送代码、创建推送版本标签、上传正式APK与校验文件到对应GitHub Release，并回读确认。具体顺序见`docs/Git版本管理.md`；这项长期约定无需每次重新确认。

Git迁移已核对11个快照；最新纯源码导出通过33项检查和独立Unsigned构建，28项Web资产、DEX/资源表与正式1.4.1一致。详见`docs/Git迁移验证.md`。私有远程仓库为https://github.com/super-crystal/KnowWeather，本机origin使用其HTTPS地址，远程同步通过Git Credential Manager授权。

2026-10-25已完成远程同步：main、11个注释标签及11个正式Releases。每版含原签名APK和SHA256SUMS.txt，GitHub回读大小/摘要与原件一致；latest为v1.4.1。[发布入口](https://github.com/super-crystal/KnowWeather/releases)。本轮仅迁移版本管理，未修改应用运行功能或重新发送旧版邮件。
