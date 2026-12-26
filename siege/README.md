# 烬夜关 · 雪夜狼烟

> 本项目默认试玩的 3D 主版本（Three.js + Blender 骨骼动画建模）。根目录另有 2D Canvas 版《亡灵杀手 · 夏侯惇》，见上级 `README.md`。

从 Git 恢复后，在 `siege` 目录依次运行 `npm ci` 和 `npm run build`，即可生成 `play.js` 与离线版 `烬夜关.html`。仓库保留 Blender 工程和运行时模型，构建游戏无需重新导出模型。测试截图、录屏和本地存档不随 Git 保存。

用浏览器打开 `烬夜关.html` 可离线试玩。也可以在当前目录运行 `node preview.cjs`，访问 http://127.0.0.1:63946/ 。请选定一个入口持续游玩。铜钱与换装记录使用浏览器 localStorage 保存，文件版与本地服务版可能使用不同存档。

## 战役武魂

第一次清场转进据点时，点按卡片或用数字键 1、2、3 选择本次出战的武魂。等候五秒默认选择逐月，暂停时倒计时停止。将魂录的独立单挑保留原有装备和招式。

| 武魂 | 触发方式 | 效果 |
| --- | --- | --- |
| 1 逐月 | 普攻第三刀或蓄力连段末刀 | 向前放出约 8 米的穿透刀气，每个敌人只受一次 24 点伤害 |
| 2 留影 | 翻滚 | 起点留下冰印，0.43 秒后对半径 3.25 米内的敌人造成 38 点重击 |
| 3 天罚 | 踏空坠落地 | 在 6.4 米内分三次追击，每次 41 点伤害，单个目标可以连续中雷 |

用 `node lord-test.cjs --opening` 检查雪原战斗、三种武魂伤害、霜獠招式、狂暴冰棘与十关战役。

## 首领战

在「将魂录」单挑，或直接访问 http://127.0.0.1:63946/#lords 。单挑可反复练习。

- 霜獠突阵后接霜镰横扫，绕背可以避开。冰棘封桥从脚下向两侧连续爆开，半血后提前使用，最后向前后各追加一处冰棘。
- 玄甲鬼王先快斩再蓄力断岳，半血后插入反手追斩。断岳蓄力 1.48 秒，最后 0.39 秒锁定方向，看到金色地面再侧闪。
- 沉舟 · 铁螯用双钳封路，跃起后避开水浪的落点。
- 碧霄 · 应渊先引雷，再扑向起跳时锁定的位置。雷阵中心先落雷，外围成对引爆。狂暴后外围从六点增加到八点。
- 断岳和坠天撼岳收招后各有 1.36 秒破绽，追击增伤 35%。

首领行为与预警在 `lords.js`，独立特效池在 `lord-fx.js`。运行 `node evasion-test.cjs` 检查判定，`node lord-test.cjs --giants` 分阶段检查三名首领，`node evade-test.cjs` 跑战役。用 `node reel.cjs --giants` 录制招式演示，需 Edge 和 Python 的 imageio-ffmpeg。

## 横屏与战斗

固定 16∶9。手机竖拿时画布旋转并同步转换输入，桌面窄窗保持横向画面。主菜单右上可全屏，浏览器不支持时可用浏览器自身的全屏功能。「观将」支持旋转、缩放，并可查看实机模型渲染的正面、侧面和背面。「招式谱」可查操作。选择「演武」或打开 [动作预览](http://127.0.0.1:63946/#dojo) 可循环查看奔跑、连斩和受击。支持慢放、转动视角、缩放和直接出战。

| 输入 | 动作 |
| --- | --- |
| 点地、WASD 或方向键 | 按下即走，按住鼠标右键可持续跟随指针。近敌自动三连斩，主动后撤可脱离普攻 |
| 点敌 | 锁定追击，点地解除 |
| 双击或空格 | 消耗 18 气力向目标方向翻滚 |
| 快速滑动或 Q | 消耗 38 气力向前突袭，可斩杀首个杂兵并回血。鬼王仅受伤害 |
| 长按或按住 F | 满蓄力后自动劈地。收招时点按或按 F，先挑飞再回旋收招 |
| R / G | 架刀 / 踏空坠。架刀或翻滚可以提前结束部分攻击的收招动作 |
| 怒满后点绝技或 E | 施放已装备绝技 |
| 暂停或 Esc | 继续或回营 |

追击、翻滚、突袭、架刀、踏空坠和绝技可在即将可用前 160 毫秒预输入，保留最后一次有效指令。切换场景或暂停会清空待执行指令。运行 `node controls.cjs` 可验证输入衔接与后撤距离。

从落雪驿到无明殿共十关，合计 222 敌，含六名首领。落雪驿和断魂桥共六处战斗，击破 44 名守军后才会遇到霜獠。小地图橙点和场上红旗标出未清据点，清场后会自动前往最近的据点，点地或 WASD 可接管并改道。点下方目的地继续自动赶路。关内清场后转进下一据点时恢复 18 气血，前三关过阵恢复 24 气血，第四关起过阵恢复 54 气血。

落雪驿的伏兵中就有黄血条的长戟卫。红色长条表示直刺范围，蓄力开始后方向固定。横移出红带或绕到背后可避开，重击可以打断蓄力。攻击命中前最后 0.21 秒内在危险区域翻滚能触发瞬闪，随后点按或按 F 使出回身斩。

第四、六、八、十关会出现紫血条的骸骨斧卫。横扫覆盖身前扇形，绕到背后可以避开。下劈瞄准前方圆形区域，侧闪后可趁收斧追击。两种招式交替使用，重击可打断蓄力。

击杀即结算铜钱，战败或回营仍保留。首次试玩有 200 铜钱。商店有兵刃、战甲、绝技各三件，点击试装或演武查看效果。装备共用现有模型，通过材质变色与属性区分。

## 战斗预览

`dojo.jpg` 是当前演武界面的截图。`snowpass.mp4` 记录了换绑前的战斗版本，是在 Edge 中按固定时间步驱动实际游戏后输出的带音效片段。画面由试玩版实时场景渲染，输入由测试脚本驱动，导出帧率不代表实机运行速度。单局行进和战斗画面可查看 `snow.jpg`、`bridge.jpg`、`camp.jpg` 与 `gate.jpg`。

## 实现与素材

- `route.js` 定义各区通行范围、桥口路径与小地图。`arena.js` 创建桥、河流与营地。`blade.js` 从武器姿态采样握点、刃尖轨迹，生成动态刀光。`sound.js` 将 CC0 刀击音与合成风声、低频及金属泛音混合。来源与许可见 `art/README.md`。
- 主角的战斗、演武与商店绝技试演使用 Blender 绑定的骨骼动画。`motion.js` 控制步幅、动作混合和接触时间。`drill.js` 安排演武动作。正斩、反斩、旋斩与蓄力动作使用各自的接触时间。命中停顿、推力、死亡落点、尘雾和碎屑均由当次命中驱动。

- `main.js` 管理输入、动作时间、敌人、战局与镜头。`general.js` 实现三渲二分层光照、反向外壳描边、布料和关节动画。`effects.js` 绘制立体刀弧、打击火星、落雷与追击提示。
- `shop.js` 管理试装、购买与存档。`art/README.md` 记录原创雪关、战场地面与商品图使用的内置图像生成工具和提示词。
- 主角为原创朔狼的约三头身造型。Blender 脚本 `models/qhero.py` 负责身体、装备与导出，`models/qhead.py` 构建头部和五官。运行时用顶点色、分层光照和背面外扩描边表现卡通造型。眉眼笔触使用独立材质。
- 主菜单和观将使用 `models/shuolang-q.glb`。战斗和演武使用 `models/shuolang-q-rig.glb`。可编辑工程 `models/shuolang-q-rig.blend` 含完整网格、蒙皮权重与 14 个动作。详见 [动作来源、许可和重建步骤](models/motion/README.md)。
- `shuolang-q-sheet.jpg` 和 `models/shuolang-q-face.jpeg` 由同一模型渲染，分别用于观将三视图和战斗头像。原来的写实比例工程及其设定图另外保留。
- 本版只研究了 [实机截图与操作](https://game.3loumao.org/532505947)、[雪地战斗画面](https://www.reimarufiles.com/2013/01/25/mobile-game-undead-slayer-slashes-south-east-asia/) 和 [技能商店评测](https://www.148apps.com/zombies/undead-slayer-review/)。没有使用原游戏资产。

## 构建与验证

在本目录运行。修改 JS 或 HTML 后需要重新打包，刷新预览页即可。

```powershell
npm install
npm run build
node test.cjs
node controls.cjs
node simulate.cjs
node journey.cjs
node sheet.cjs
```

- `test.cjs` 用 Edge 验证离线版、商店、存档、观将、战斗、手机横竖切换并输出预览图。
- `motion-test.cjs` 检查演武、骨骼、慢放和出战，输出动作对照图。
- `controls.cjs` 用固定时间步检查手势、连招、装备属性和三种绝技。
- `simulate.cjs` 模拟战败、重开与通关。`sheet.cjs` 从高精度模型渲染三视图。
- `node journey.cjs` 逐段检查通关路线及截图。`node reel.cjs` 导出视频，需 Python 的 `imageio_ffmpeg`，中间文件保存在项目的 `.tmp_shots` 目录内。
- 仅重建 Q 版角色时需要 Blender。请在 siege 目录运行。下面的命令会更新同名输出文件，如有手工修改请先另存。

```powershell
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/qhero.py
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/extract.py
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/retarget.py -- --chibi
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/check-motion.py -- --chibi
node sheet.cjs
npm run build
node motion-test.cjs
```
