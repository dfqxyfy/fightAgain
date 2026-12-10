# dragonFighting → fightAgain 功能复刻清单

按原作模块整理。状态：`未做` / `骨架` / `进行中` / `已还原`  
原则：逐项对照原作界面与数值，尽量还原；完成一项再开下一项。

---

## A. 大厅框架（优先）

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| A1 | 大厅主界面 UI_Hall（背景、顶栏货币、布局） | UI_Hall | 战斗页 bg_1 + 顶栏货币 | 已还原 |
| A2 | 底栏五页签 商城/角色/战斗/武器/藏品 | Module_* | 图标已对齐 hallModuleData | 已还原 |
| A3 | 左右侧活动按钮（任务/签到/设置/公告/基金/战令等） | hallBtnConfig | 按 leftOrRight 布局+解锁+可领弹窗 | 已还原 |
| A4 | 模块解锁提示 UI_UnLockView | module_unlock | 页签/侧栏未解锁弹提示 | 已还原 |
| A5 | 设置（音效/振动等） | UI_Setting | 音效开关存档 | 已还原 |
| A6 | 公告 | UI_GameGongGao / dragongongao | 简易公告弹窗 | 骨架 |
| A7 | 加载/进游戏 UI_Loading / UI_Entry | 有 | 资源 preload | 骨架 |

---

## B. 战斗入口 Module_Fighting

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| B1 | 关卡选择（单章大怪+左右翻页，非列表） | Module_Fighting | Banner/绿难度/红战力/黄开始 | 已还原 |
| B2 | 难度切换弹层 UI_DifficultyChange | UI_DifficultyChange | 绿胶囊+弹层 | 已还原 |
| B3 | 推荐战斗力气泡 denji_3 | needPowerLabel | 已对齐截图 | 已还原 |
| B4 | 开始战斗扣体力 | needtili | 黄按钮 anniu_1 | 已还原 |
| B5 | 扫荡仅进度100%显示；日次数 3+10 | saoDangBtn | GetLevelProForHall | 已还原 |
| B6 | 最高生存进度+挂机+副本 | guaJi/RaidBtn | 挂机可领，副本占位 | 进行中 |
| B6 | 关卡选择弹窗 UI_ChangeLevel | 有 | 左右翻页代替 | 骨架 |
| B7 | 挂机宝箱 / 离线奖励 | guajibox / addBoxTime | claimHangBox + 倒计时 | 已还原 |
| B8 | 体力购买 UI_AddPower | 有 | 未做 | 未做 |

---

## C. 局内战斗 Logic_Game（核心）

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| C1 | 战斗场景背景/地面 | UI_Game | 原作战场沙地 + Levelbg 墙 `wall_*` / `wall{style}_*` | 已还原 |
| C2 | 玩家角色与移动 | UI_GamePlayer | 底栏仅一只小熊横向拖动，枪口在防线处 | 已还原 |
| C3 | 龙身分段 HP / 路径移动 / 加速 | dragoninfo+dragonlevel | 官方 pathConfig + 50px密化 + 火车跟随 + 多波 | 已还原 |
| C4 | 武器自动开火（CD、倍率、武器加成） | BaseSkill | skillcd+attackstate 表驱动；WeaponRuntime 分发 | 已还原 |
| C5 | 子弹表现（对应武器弹道） | dragonbullet | 按 attackres 映射 bulletImg/bulletspine，序列帧取首帧 | 已还原 |
| C6 | 开局武器三选一 / 词条三选一 | UI_GameWord | boxinfo 2词条/3副武器/4高级；武器三选一已接 | 已还原 |
| C7 | Buff 叠层 Logic_BuffControl | dragonbuff | citiaoshuzhitype→dragonbuff 映射 state.buffs | 进行中 |
| C8 | 胜利结算 UI_GameWin + 奖励 | levelaward* | 有结算+发奖 | 已还原 |
| C9 | 失败 / 复活 UI_GameRevive（3 次） | 有 | 有复活 | 已还原 |
| C10 | 暂停 / 倍速 | UI_GamePause | 暂停键+原速/2倍 | 已还原 |
| C11 | Boss 来袭 UI_BossComming | 有 | 开局「病毒来袭」 | 骨架 |
| C12 | 战斗音效 atk_* / BGM | audio | 有 BGM，缺按武器 SFX | 骨架 |

---

## D. 商城 Module_Shop

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| D1 | 每日特惠货架 todayShop（权重/折扣/限购） | Module_Shop | 有 | 已还原 |
| D2 | 广告领取 / 免广卡 | adCount | 模拟广告 | 骨架 |
| D3 | 刷新商店 | refresh | 有免费刷新 | 已还原 |
| D4 | 金币礼包 | type=3 | 有 | 已还原 |
| D5 | 宝箱商店 shopBoxLevel / 开箱 | UI_OpenBox | 开箱/高级开箱 | 已还原 |
| D6 | 商品详情 UI_ShopInfo / PropInfo | 有 | 未做 | 未做 |

---

## E. 角色升级 Module_UpLevel

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| E1 | 三轨升级 攻/暴/暴伤 + 金币消耗 | player_Uplevel | 有 | 已还原 |
| E2 | 角色展示 / 皮肤 | dragonrole / skin | 仅 role_1 | 骨架 |
| E3 | 战力刷新展示 | 有 | 有数值 | 已还原 |
| E4 | 进阶 UI_JinJieView | 有 | 钻石进阶+5%攻 | 已还原 |

---

## F. 武器仓库 Module_WareHouse

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| F1 | 武器列表图标+品质 | dragonskill | 有 | 已还原 |
| F2 | 碎片升级 weaponlevel | 有 | 已接表 | 已还原 |
| F3 | 装备栏（多槽） | dressUp | 最多 6 | 已还原 |
| F4 | 武器详情 UI_EquipInfo | 有 | 页内简详情 | 骨架 |
| F5 | 神话武器 31–34 解锁 | 红武精粹 | 列表含 31–34 | 骨架 |

---

## G. 藏品 Module_Collectibles

| # | 功能 | 原作 | 现状 | 状态 |
|---|------|------|------|------|
| G1 | 藏品列表与升级 | collectibles* | 有 | 已还原 |
| G2 | 藏品详情 | UI_ColectoblesInfo | 简 | 骨架 |
| G3 | 藏品宝箱抽取 SecretGiftBox | 有 | 单抽/十连 | 已还原 |
| G4 | 属性汇总进战力 | attribute | 接入 computeAttributes | 已还原 |

---

## H. 运营/成长系统（大厅侧栏）

| # | 功能 | 解锁章 | 状态 |
|---|------|--------|------|
| H1 | 每日签到 UI_Signin / sevenday | - | 已还原 |
| H2 | 每日任务 UI_TaskView | 4 | 已还原 |
| H3 | 战令/通行证 UI_ZhanLingView | 4 | 已还原 |
| H4 | 成长基金 UI_JiJinView | 6 | 已还原 |
| H5 | 神器/神话任务 UI_WeaponTaskView | 8 | 骨架 |
| H6 | 英雄秘宝抽卡 UI_GetGoodProp | 10 | 已还原 |
| H7 | 兑换码 UI_DuiHuanMa | - | 未做 |
| H8 | 首充/月卡等礼包 | - | 未做 |
| H9 | 更多游戏 / 订阅 / 桌面 / 游戏圈 | - | 未做（可后置） |

---

## I. 数值与存档（贯穿）

| # | 功能 | 状态 |
|---|------|------|
| I1 | excel 表加载（关卡/技能/升级/商店等） | 已还原（excelData 173 张；核心 js/data 接线） |
| I2 | 本地存档 fightAgain_save | 已还原 |
| I3 | 体力回复 addPowerTime=20 分 | 已还原 |
| I4 | 红点系统 | 未做 |
| I5 | 资源自包含（无 symlink / 不依赖 CDN） | 已还原（见 assets/remote/download_fails.txt） |

---

## 建议复刻顺序（尽量还原）

1. **A1+A2+A3** 大厅框架与侧栏（先像原作）
2. **B1–B5** 战斗页完整交互
3. **C1–C12** 局内战斗逐项加深
4. **D / E / F / G** 四大页签精细化
5. **H1–H6** 运营系统按解锁章补齐

---

## 风格复刻验证

对照原作表、资源和画面约定：

```bash
node fightAgain/scripts/verify_replica.js --rounds 5
```

每轮重新读表、读源码、创建战斗，并写入 `scripts/replica_report.json`。检查分段数、难度血量、宝箱类型、技能 CD、弹速，以及身/头图、墙、宝箱、词条底板和子弹映射。任一项失败则退出码非 0。

## 当前进度摘要

- 可玩闭环：大厅 → 开战 → 词条 → 结算；挂机/开箱/签到/任务/战令/基金/抽卡已接线  
- 主五包 CDN 已落地（失败 3 个，见 download_fails.txt）；本地 resources/animation 实拷；assetMap ~10510 keys  
- 本里程碑不做：完整 Spine、MiNiGame* 副玩法、完整 IAP  
