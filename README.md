# fightAgain

仿照 `dragonFighting` 重写的微信小游戏（Canvas 2D + 原包远程美术）。

## 重要结论：原项目不是源码

`../dragonFighting` 是 **解包后的 Cocos Creator 3.8.5 构建产物**，不是可编辑工程源码。本项目按原表数值重写逻辑，并从官方 CDN 拉取大厅/道具/怪物/音频资源做画面复刻。

## 用微信开发者工具打开

1. 导入：`/Users/youxy/WeChatProjects/fightAgain`
2. 类型：**小游戏**
3. AppID：`wx622c8290d74dd036`（或测试号）

## 画面与资源

已从 CDN `res.hanyougame.com/.../remote/{home,common,game,gameEffect,audio}/` 下载并映射约 **2200+** 资源键：

| 类型 | 示例 key | 用途 |
|------|----------|------|
| 货币/道具 | `prop_1001`… | 顶栏、商城、奖励 |
| 武器图标 | `wuqi_1`… | 武器页、子弹 |
| 怪物 | `guaiwu_*` / `bdjh_*` | 关卡列表、战斗龙头 |
| 大厅 UI | `Toolbar_*` `diban_*` `button_*` `bg` | 底栏、面板、按钮、背景 |
| 角色 | `role_1` `zhujue_01` | 升级页、战斗主角 |
| 词条 | `skill_*` | 局内三选一 |
| 音频 | `dt_bgm` `fight_bgm` `Click` `atk_*` | 大厅/战斗 BGM、点击音 |

资源目录：`assets/remote/*/named/`，索引：`js/data/assetMap.js`，加载：`js/core/Assets.js`。

## 玩法系统（数值来自原表）

商城 / 角色升级 / 战斗 / 武器 / 藏品；体力、难度、扫荡、词条、存档 `fightAgain_save`。

## 与原作仍有的差距

- Canvas 2D 复刻布局与素材，不是 Cocos 场景/Spine 骨骼动画逐帧一致
- 未移植全部小游戏分包与 IAP/直播玩法
- 部分 Spine 图集只取了贴图页，动画需后续接运行时

重新拉资源可运行仓库内下载脚本逻辑（见对话中的 CDN `remote/{bundle}/config.{ver}.json` 流程）。
