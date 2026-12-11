# Sun-Panel 字体自定义微应用（Font Customizer）

一个用于 [Sun-Panel](https://sun-panel.top) V2 的微应用，可在面板里可视化地修改整站字体：**上传自己的字体文件**、系统字体预设、在线字体（@font-face）、字号、字重与斜体，并实时预览、持久化保存。

- 微应用 ID：`hzhtcm-font-customizer`
- 作者：hzhtcm
- 当前版本：1.1.0

## 功能

- **上传自有字体（默认方式）**：选择本地的 woff2 / woff / ttf / otf 字体文件（≤ 20 MB），自动注入 `@font-face` 并应用到整站。字体二进制存入浏览器 IndexedDB，刷新后自动恢复，无需公网地址、也不必在每台设备预装字体。
- 系统字体预设：默认、微软雅黑、苹方、思源黑体、思源宋体、霞鹜文楷、鸿蒙 Sans、MiSans、阿里巴巴普惠体，以及完全自定义字体族。
- 在线字体：填写字体名与 woff2 / woff / ttf / otf 地址，自动注入 `@font-face`（仅允许 http/https）。
- 字号调整：正文字号（12–20px）、标题字号（14–32px），可选应用字重（100–900）与斜体。
- 安全作用范围：只作用于 `#app` 内的文本元素，主动排除图标字体（iconfont / material-icons / mdi / el-icon / iconify 等）、`<i>`、`<svg>`，并保留 `code/pre/kbd/samp` 的等宽字体，避免误伤图标与代码。
- 实时预览、保存到 Sun-Panel 用户本地缓存（`localCache.user`）、一键恢复默认。
- 跟随 Sun-Panel 明暗主题。

## 安装

1. 从本仓库 `packages/` 目录（或 [Releases](https://github.com/hzhtcm/sun-panel-font-customizer/releases)）下载 `hzhtcm-font-customizer-1.1.0.zip`。
2. 在 Sun-Panel 管理后台：应用 → 微应用 → 离线安装，上传该 zip。
3. 安装后在微应用页面打开「字体设置」，在「上传字体」标签页选择字体文件即可。

> 字体修改以注入 `<style id="sun-panel-font-customizer-style">` 的方式生效；上传的字体文件保存在浏览器 IndexedDB（`sun-panel-font-customizer` 数据库），配置保存在用户本地缓存中，均只对当前浏览器生效。

## 字体文件说明

- 支持格式：`.woff2`（推荐，体积最小）、`.woff`、`.ttf`、`.otf`。
- 单文件上限 20 MB。中文字体建议先做子集化并转成 woff2，否则体积和加载耗时都会明显增加。
- 上传后立即生效，可在页面内「实时预览」查看效果，再点「应用并保存」持久化。
- 「移除」会同时清除 IndexedDB 中的字体文件与已保存配置。

## 开发

前置要求：Node.js >= 18.20

```bash
npm install
npm run dev        # 在线调试（微应用 ID 自动加 -dev 后缀）
npm run build      # 构建生产版本
npm run pack       # 打包，产物在 packages/*.zip
npm run lint       # 代码检查
```

## 目录结构

```text
config/                     应用与组件配置（app.config.js / components.config.js）
locales/                    语言包（zh-CN.js / en-US.js）
src/components/
  fontCustomizer.js         字体设置页面（核心逻辑与样式）
  mainPage.js               页面组件注册
  widget.js / widgetConfig.js  小部件组件
src/main.js                 框架入口（勿改）
public/                     图标等静态资源
build/ scripts/             构建与模板工具（勿改）
packages/                   打包产物（*.zip）
```

## 说明

本项目基于 Sun-Panel 官方微应用模板 [microapp-hello-world](https://github.com/Sun-Panel/microapp-hello-world) 开发，遵循 `@sun-panel/micro-app` SDK 规范。
