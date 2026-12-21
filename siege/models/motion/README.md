# 朔狼的动作来源与重定向

这四个文件来自 Kay Lousberg 的 [KayKit Character Animations](https://kaylousberg.com/game-assets/character-animations) 1.1，使用 Rig_Medium。作者按 CC0 发布，许可原文保存在 [LICENSE.txt](LICENSE.txt)。只取人形动画，成品使用项目自有朔狼的网格、材质和武器。

[下载镜像与固定版本](https://github.com/GeorgeQLe/assets-kaykit-3d-characters/tree/af08a62d3669370ec4636ae6314b38cdcd5dd759/assets/kaykit/character-animations-1.1/Animations/gltf/Rig_Medium/)

| 本地文件 | 镜像文件 | 用途 |
| --- | --- | --- |
| General.glb | Rig_Medium_General.glb | 待机、轻击和重击反应 |
| Run.glb | Rig_Medium_MovementBasic.glb | 常速跑、冲刺 |
| Melee.glb | Rig_Medium_CombatMelee.glb | 横斩、斜斩、竖劈、跳劈、刺击、回旋和格挡 |
| Extra.glb | Rig_Medium_MovementAdvanced.glb | 前闪身形 |

在 siege 目录中依次运行下面的命令。已有绑定工程的手工调整请先另存，重建会更新同名输出文件。

```powershell
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/qhero.py
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/extract.py
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/retarget.py -- --chibi
& 'D:\Blender 5.3\blender.exe' -b --factory-startup --python-exit-code 1 -P models/check-motion.py -- --chibi
node sheet.cjs
npm run build
node motion-test.cjs
```

- extract.py 在 Blender 中读取源骨架、各动作槽和逐帧世界变换，写入可再生的 .cache.json。
- retarget.py 带 --chibi 参数时从 shuolang-q.blend 创建新骨架和蒙皮，匹配手臂的初始角度，对双腿做两节逆向运动学求解，把右手握点绑定到 Grip。以每秒 30 帧烘焙 14 个动作，格挡片段留作备用。
- shuolang-q-rig.blend 保存减面前的角色。默认播放 Running_A。选中 Shuolang 骨架，在动作编辑器切换动作，按动作长度修改播放范围。游戏使用减面后的 shuolang-q-rig.glb。
- motion.js 根据战斗时钟混合骨骼姿势。横斩采用水平斩的反向片段，衔接斜斩和回旋。挑月使用竖劈的逆序片段并叠加上升位移。翻滚使用前闪姿势并叠加翻转。角色实际移动、伤害范围和命中判定由 main.js 负责。
- 两种跑动的 Q 版步幅均为每周期 4.46 × 0.798 个场景单位。如果修改步幅，同时修改 retarget.py 的支撑脚位移和 motion.js 的播放速率。
