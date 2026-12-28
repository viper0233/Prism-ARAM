# 从源码构建

[首页](../README.md) · [实现细节](./开发说明.md) · [数据来源](../NOTICE.md)

日常使用请直接解压 [Windows 包](../downloads/Prism-Windows-x64-0.2.zip?raw=true)。以下步骤供维护者使用。

## 编译

已验证的构建环境为 Linux x86-64、Python 3.12、GCC 14、支持 `i386pep` 的 GNU ld 2.44 和 Node.js 24。Python 脚本仅依赖标准库。下列命令从仓库根目录运行。

```bash
# 只生成离线 HTML，输出到仓库根目录
python3 src/pack.py

# 生成 HTML 并将它嵌入 Windows x64 桌面程序
python3 src/build.py

# 编译、校验发行包并运行基础测试
python3 scripts/check.py

# 将桌面程序、HTML、使用说明、源文件及测试打包到 dist/
python3 scripts/package.py
```

`src/build.py` 直接使用系统编译器和链接器，交叉构建时指定微软 x64 调用约定。如果链接器报告不支持 `i386pep`，可用 `ld -V` 查看目标列表。Windows 下的 MinGW-w64 构建分支尚未实测。不同编译器版本的产物校验值可能不同。

## 识别与模拟联调

在开发机安装 Noto Sans CJK SC、Noto Serif CJK SC 字体和 `@napi-rs/canvas` 后运行以下命令。

```bash
npm install --no-save --package-lock=false @napi-rs/canvas
python3 scripts/check.py --vision
```

测试会合成不同分辨率的标题，检查区域裁剪、识别、推荐和悬浮条消息。未直接调用 Windows 游戏客户端。模拟结果不能用来估算实战识别率。

## 仓库结构

| 路径 | 用途 |
| --- | --- |
| `src/native/` | 热键、单次画面读取、悬浮条和本地缓存 |
| `src/engine.js` | 推荐排序、已选强化联动和出装逻辑 |
| `src/vision.js`、`src/features.js` | 识别和字形特征 |
| `src/sync.js`、`src/update.js`、`src/daily.cjs` | 数据同步、会话切换、可选定时任务 |
| `src/data.js` | 内置的国服统计快照 |
| `tests/` | 推荐、更新、协议、缓存及识别测试 |
| `scripts/` | 检查、打包和生成 README 示例图 |
| `downloads/` | 已核对的 Windows 发行包及校验值 |

更新示例图可运行 `node scripts/preview.cjs`。如需复核原始样本与哈希，请看[快照准备步骤](./开发说明.md#数据溯源)。
