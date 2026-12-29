# 从源码构建

[首页](../README.md) · [实现细节](./开发说明.md) · [数据来源](../NOTICE.md)

日常使用请直接解压 [v0.3.0 Windows 测试版](https://github.com/viper0233/Prism-ARAM/releases/download/v0.3.0/Prism-Windows-x64-0.3.zip)。以下步骤供维护者使用。

## 编译

已验证的构建环境为 Linux x86-64、Python 3.12、GCC 14、支持 `i386pep` 的 GNU ld 2.44 和 Node.js 24。Python 脚本仅依赖标准库。下列命令从仓库根目录运行。

```bash
# 只生成离线 HTML，输出到仓库根目录
python3 src/pack.py

# 生成 HTML 并将它嵌入 Windows x64 桌面程序
python3 src/build.py

# 校验历史包、编译当前源码并运行基础测试
python3 scripts/check.py

# 生成当前版本的压缩包、独立 HTML 和校验文件，输出到 dist/
python3 scripts/package.py
```

`src/build.py` 直接使用系统编译器和链接器，交叉构建时指定微软 x64 调用约定。如果链接器报告不支持 `i386pep`，可用 `ld -V` 查看目标列表。不同编译器版本的产物校验值可能不同。

## 在 Windows 上构建

已在 Windows x64 验证 Python 3.12、Node.js 24 和 [w64devkit 2.12.1](https://github.com/skeeto/w64devkit/releases/tag/v2.12.1)（GCC 16.2、GNU ld 2.47）。确保当前终端能找到 `python`、`node` 以及同一套 MinGW-w64 的 `gcc`、`ld` 和 `objdump`。普通用户无需安装这些开发工具。

```powershell
python scripts/check.py
python scripts/package.py
```

构建脚本在清理临时目录前恢复工作目录。测试脚本使用 Win32 模拟接口，运行测试不会截取屏幕或注册系统热键。`tests/hero.c` 用模拟的 WinHTTP 响应检查本机英雄查询、重名处理、异常数据和超时。测试不会连接真实对局。

## 核对 v0.3.0 成品

`scripts/check.py` 中的历史包检查针对 `downloads/` 下的 v0.2.0 存档，新版打包不会改写该目录。`scripts/package.py` 会重新构建程序、检查压缩包和内嵌页面，并在 `dist/` 输出以下三个文件。

| 文件 | 用途 |
| --- | --- |
| `Prism-Windows-x64-0.3.zip` | 完整解压后，从 `Prism-0.3/` 运行 `Prism.exe` |
| `Prism-0.3.html` | 与压缩包内的 `Prism.html` 内容相同 |
| `SHA256SUMS.txt` | 记录上面两个文件的 SHA-256 |

在 Linux 仓库根目录运行 `(cd dist && sha256sum -c SHA256SUMS.txt)`。在 Windows PowerShell 中，执行以下命令并将两个哈希值与文件名逐一对照。校验已发布的附件时，使用[同一发布页](https://github.com/viper0233/Prism-ARAM/releases/tag/v0.3.0)的校验文件。

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath .\dist\Prism-Windows-x64-0.3.zip, .\dist\Prism-0.3.html | Format-List Path,Hash
Get-Content -LiteralPath .\dist\SHA256SUMS.txt
```

## 识别与模拟联调

在开发机安装 Noto Sans CJK SC、Noto Serif CJK SC 字体和 `@napi-rs/canvas` 后运行以下命令。

```bash
npm install --no-save --package-lock=false @napi-rs/canvas
python3 scripts/check.py --vision
```

在 Windows 上可运行 `python scripts/check.py --vision`，本机验证使用 `@napi-rs/canvas` 0.1.100。测试优先使用上述字体，若只有 Noto Sans SC 和 Noto Serif SC 则在测试进程中使用别名并打印实际字体。字体版本和渲染方式可能影响识别结果。

测试会合成不同分辨率的标题，检查区域裁剪、识别、推荐和悬浮条消息。未直接调用 Windows 游戏客户端。模拟结果不能用来估算实战识别率。

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `src/native/` | 热键、单次画面读取、悬浮条、本机英雄查询和本地缓存 |
| `src/engine.js` | 推荐排序、评级、已选强化联动和出装逻辑 |
| `src/vision.js`、`src/features.js` | 识别和字形特征 |
| `src/sync.js`、`src/update.js`、`src/daily.cjs` | 数据同步、会话切换、可选定时任务 |
| `src/data.js` | 内置的国服统计快照 |
| `tests/` | 推荐、更新、协议、缓存、英雄查询及标题识别测试 |
| `scripts/` | 检查、打包和生成 README 示例图 |
| `downloads/` | v0.2.0 历史包及校验值 |
| `dist/` | 本次构建生成的待发布文件 |

更新示例图可运行 `node scripts/preview.cjs`。如需复核原始样本与哈希，请看[快照准备步骤](./开发说明.md#数据溯源)。
