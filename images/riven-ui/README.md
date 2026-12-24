# 紫卡预览素材

除 ice 子目录外，本目录的卡片组件取自 Overframe 的公开静态资源镜像，资源为游戏 UI 组件；并非 Overframe 原创卡面。卡面属性插图由项目现有 `riven-art.json` 对应的 MOD 美术提供。

来源：`https://static.overframe.gg/static/images/mod/`，获取于 2026-11-27。WARFRAME Wiki 的 [Mod/Assets](https://wiki.warframe.com/w/Mod/Assets) 将这些组件列为可从 Warframe Companion 或 Warframe Arsenal Twitch Extension 获取的游戏资源。镜像文件名：

- `OmegaFrameTop.png`、`OmegaFrameBottom.png`、`OmegaSideLight.png`：紫卡边框与侧光。
- `RivenLowerTab.png`：底部信息栏。
- `SilverBackground.png`：卡面底纹。
- `RankCompleteLine.png`、`RankSlotActive.png`：等级装饰。
- `RivenIcon.png`：紫卡图标。

游戏美术版权属于 Digital Extremes；该目录用于非官方粉丝工具的界面展示。

## 冰融合框

本机游戏 SharedLibraryAS3_l.swf 的 IceOmega 帧对应的上下框、10 枚碎冰和 160 帧位移，以及同名法线贴图。来源映射记录在站点外 references/rivens/ice-omega/README.md。普通紫卡与冰融合紫卡共用碎片和位移数据。浏览器模拟光照，减少动态效果时仅加载两张静态框。
