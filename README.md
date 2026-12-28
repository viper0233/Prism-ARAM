<div align="center">

# 棱镜 · Prism ARAM

**英雄联盟国服海克斯大乱斗助手**

[![构建与测试](https://github.com/viper0233/Prism-ARAM/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/viper0233/Prism-ARAM/actions/workflows/check.yml)

在三选一界面按一下 <kbd>F8</kbd>，并排看持有胜率、已有强化的联动和核心出装。

[**下载 Windows x64 免安装版**](https://github.com/viper0233/Prism-ARAM/releases/download/v0.2.0/Prism-Windows-x64-0.2.zip)　·　[独立 HTML 版](https://github.com/viper0233/Prism-ARAM/releases/download/v0.2.0/Prism-0.2.html)　·　[使用指南](./docs/guide.md)　·　[更新记录](./CHANGELOG.md)　·　[问题反馈](https://github.com/viper0233/Prism-ARAM/issues/new/choose)

Windows 11 x64　 /　 简体中文　 /　 [v0.2.0 测试版](https://github.com/viper0233/Prism-ARAM/releases/tag/v0.2.0)

</div>

![三选一示例。阿卡丽已选全凭身法，候选为珠光护手、最终形态和大地苏醒。综合模式首选右侧的大地苏醒。](./docs/assets/compare.svg)

**为什么右边的胜率更低，却是首选？** 在上图的 16.24 样本里，按胜率排序时「最终形态」领先。阿卡丽已经拿到了「全凭身法」，更多位移可以触发「大地苏醒」，所以综合模式给这组搭配加了 4.7 分。这个分数只改变排序，右侧的持有胜率仍是 43.57%。图中数值由[内置数据和推荐引擎](./scripts/preview.cjs)生成。

## 第一次使用

1. [下载安装包](https://github.com/viper0233/Prism-ARAM/releases/download/v0.2.0/Prism-Windows-x64-0.2.zip)，解压整个文件夹，双击 `Prism.exe`。电脑上需有 Edge 或 Chrome。可以用 [SHA-256](https://github.com/viper0233/Prism-ARAM/releases/download/v0.2.0/SHA256SUMS.txt) 核对文件。
2. 按 <kbd>H</kbd> 选择本局英雄。已经拿过强化时，点「添加已选强化」补上。
3. 游戏使用无边框或窗口模式。等三张卡出现后按 <kbd>F8</kbd>，按屏幕的左、中、右顺序看结果。识别有误就点卡名纠正。
4. 自己在游戏里选好后，在助手中点「记为已选」。下一轮推荐就会考虑这张强化。

**想先试一下？** 打开右上角的「识别设置」，运行自检或测试快捷键。也可以用 Edge 打开压缩包里的 `Prism.html`，直接搜索、粘贴截图或比较出装。独立页面没有全局热键和桌面悬浮条。

## 功能速查

| 需要做什么 | 操作 |
| --- | --- |
| 换英雄 | 按 <kbd>H</kbd>，支持名字、称号、常用外号和拼音首字母 |
| 识别三张牌 | 按 <kbd>F8</kbd>，或在助手中按 <kbd>Ctrl</kbd> + <kbd>V</kbd> 粘贴完整截图 |
| 修正单张 | 按 <kbd>1</kbd>、<kbd>2</kbd>、<kbd>3</kbd> 对应左、中、右 |
| 看搭配和冲突 | 点击卡片查看推荐依据，在「胜率＋联动」和「只看胜率」之间切换 |
| 比较出装 | 点任意候选的「看出装」，再进「更多路线」 |
| 开始下一局 | 点「新一局」清空记录，并启用已下载的新数据 |

## 数据怎么更新

助手按北京时间每天检查一次。当天首次打开会检查，持续运行时跨日也会检查。国服版本号不变、数据源新增对局时也会重算。无法联网时，仍可查询上一次通过校验的数据。

点右上角的国服版本号，可以分别查看**样本统计到哪天**和**助手上次检查的时间**。数据源按批次发布，游戏刚更新时可能需要等一段时间。关闭助手后的检查可以通过[可选每日任务](./docs/guide.md#关闭助手后也检查)开启。

- 统计取自 [AramHex 国服常规局](https://github.com/czgreat/aramhex-data)。持有胜率按结算时持有该强化的对局计算。OP.GG 链接用于对照。
- 低于 3,000 场或识别待确认的选项不参与首选排序。联动分来自手写规则，双强化组合没有单独的实测胜率。详细口径见[推荐说明](./docs/guide.md#推荐怎么算)。
- 自带的 16.24 快照覆盖 173 位英雄、238 种有统计的强化。程序会根据后续数据调整推荐。新增机制的手写规则随软件版本维护。

## 隐私与兼容性

仅在按下识别快捷键时读取前台窗口中部的一条画面，识别在本机完成。请先确认游戏在前台。助手不保存或上传截图，不读取游戏进程内存，不注入游戏，也不会代替玩家操作。

当前是未签名的个人测试版。已做离线测试和模拟联调，实际游戏画面、Windows 热键及计划任务仍需实机验证。请遵守所在服务器的第三方工具规则。遇到系统拦截时请保留系统防护，可改用压缩包内的 HTML 页面。

## 开发与反馈

- [构建与测试](./docs/build.md) · [技术说明](./docs/开发说明.md) · [反馈与贡献](./CONTRIBUTING.md)
- [数据来源及许可](./NOTICE.md) · [更新记录](./CHANGELOG.md)

海克斯大乱斗统计数据（[github.com/czgreat/aramhex-data](https://github.com/czgreat/aramhex-data)），[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/deed.zh-hans)。随包统计数据仅限非商业用途。

棱镜是独立项目，与腾讯、Riot Games、OP.GG 及数据作者无隶属或背书关系。
