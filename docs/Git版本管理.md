# 知天气的 Git / GitHub 工作方式

当前开发目录就是 Git 工作区，`main` 保存后续开发。旧版文件夹继续作为本地只读备份，后续用提交、标签和发布记录管理版本，不再为了每次发布复制整份项目。

## 已导入的版本

已从核验过的本地归档导入1.0.0～1.4.1，共11个快照和`v1.0.0`～`v1.4.1`标签。提交时间是本次导入时间，没有伪造旧作者或开发日期。每个快照的APK哈希、原生源码完整性在`docs/version-import.json`及标签说明中。

1.0.0～1.2.3缺少原始Java源码，只保留当时真实网页源码、资源和原DEX；`native-compiled/classes.dex`是这些版本独立重建所需的历史例外。1.2.4及以后保存对应完整Java源码。没有拿最新版源码冒充旧版。

`docs/releases/`保存逐版修改说明；`docs/releases/manifest.json`记录全部已发布APK的大小和SHA256。APK存放在GitHub Releases，不进入Git源码历史。

## 日常修改

```powershell
git status
git diff
git add <本次修改的文件>
git commit -m "描述这次修改"
git push origin main
```

查看旧版时可以直接浏览标签；需要运行旧版，再临时建立工作树，例如`git worktree add ../weatherly-inspect v1.4.0`。不需要预先保存11份工作目录。

## 构建和发布

当前构建脚本使用Windows PowerShell/PowerShell7、JDK21、Node.js、Android SDK Platform36及BuildTools35.0.0。城市目录已在源码中，构建不依赖工作区外的原始网站。

```powershell
node --test --test-isolation=none motion.test.mjs location.test.mjs map-health.test.mjs weather-data.test.mjs sky.test.mjs
./build.ps1 -SdkRoot <SDK路径> -Unsigned
./build.ps1 -SdkRoot <SDK路径>
```

产物放在`output/builds/`，不会覆盖已有的已发布APK。正式签名默认使用本机`.signing/`，也可以显式指定`-KeyStore`和`-PasswordFile`。克隆到另一台电脑后，先单独恢复原密钥；缺失密钥时构建会停止，或用`-Unsigned`仅做验证，不会自动生成另一套签名。

发布时更新 AndroidManifest.xml 中的版本号和版本代码，核对版本说明与发布清单。自 1.5.0 起，WebView 和原生请求的 User-Agent 自动读取已安装应用的版本号。

用户于2026-10-25确认此流程为以后新版的默认交付要求，已授权执行，无需逐次再确认：

1. 完成修改及适当验证，更新版本号、`docs/releases/<版本>.md`、`docs/releases/manifest.json`和`docs/PROJECT_STATUS.md`；本机`工作记录.md`同步记录修改、验证、当前状态及下一步。
2. 提交并推送代码，创建并推送该版本的注释标签`v<版本>`，保留已有标签。
3. 在该标签的GitHub Release填写版本说明，上传正式签名APK和`SHA256SUMS.txt`。
4. 回读远程提交、标签和上传附件的大小/SHA256；将实际交付结果写入工作记录，必要时补充提交项目状态。失败或中断时记录已完成步骤与阻塞原因，恢复后继续。

工作记录中的私有账号和机器操作细节保留本机；供仓库克隆后续作的项目状态同步到`docs/PROJECT_STATUS.md`。纯文档变更提交推送即可，不新增应用标签或APK。邮件交付遵循下方2026-11-04新约定。

## 邮件交付约定（2026-11-04）

后续交付邮件仅附对应 GitHub Release 分享链接，发送给本机工作记录中约定的两个邮箱。不再上传 Google Drive，不添加网盘链接；旧版网盘文件保留。此约定覆盖下方历史迁移记录中的网盘/邮件安排。

## 仓库范围

跟踪Java/Web源码、应用资源、构建脚本、测试、版本说明及云图来源记录。`.signing/`、密钥/密码文件、APK、输出、缓存、研究网页快照和本机工作日志被忽略；不把SDK、模拟器、ColorOS原APK或反编译目录搬进仓库。云图及地图/Leaflet来源继续按既有文档记录，不为整个项目随意添加开源授权。

GitHub 仓库 [super-crystal/KnowWeather](https://github.com/super-crystal/KnowWeather) 自 2026-11-04 起公开。当前版本和各版 APK 摘要见 [发布清单](releases/manifest.json)。本机 origin 为 `https://github.com/super-crystal/KnowWeather.git`。Windows 凭据由 Git Credential Manager 保存，不把密码或访问令牌写入项目。APK 作为 Release 附件单独发布。

## 历史迁移记录

2026-10-25 迁移时已推送 main 与 11 个注释标签，并上传对应的 11 个原签名 APK 和逐版 `SHA256SUMS.txt`，当时最新版本为 v1.4.1。上传后回读的 22 个附件均处于 uploaded 状态，每版 APK 大小和 SHA256 与原归档一致。

一次性历史上传工具`scripts/publish-archived-releases.py`读取本机旧归档和系统Git凭据，默认仅核验；显式`--apply`才发布。只允许与origin一致且有push权限的私有仓库；已有同名附件须大小/摘要一致才复用，不覆盖不同内容。它用于这次历史迁移，后续新版本按上面的构建和发布流程办理，无需重复运行导入或迁移。

本机还保存了`output/git-migration/weatherly-history.bundle`作为独立Git备份。原11个版本目录及已发安装包仍保留，不删除。迁移核验见 [Git迁移验证](Git迁移验证.md)。
