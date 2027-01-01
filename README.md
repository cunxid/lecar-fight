# LeCAR FIGHT! 实验室大乱斗

LeCAR Lab (CMU) 全员格斗小游戏 — 22 位成员(含校友)，每人一套由其代表作衍生的专属技能。

## 怎么玩

**在线版**:https://cunxid.github.io/lecar-fight/ · 本地:**双击 `index.html` 即可**（无需安装、无需服务器）。

**手机可玩**:触屏设备自动出现虚拟按键(左侧 ◀▼▶ 移动滑板,右侧 跳/拳/技/冲),菜单直接点按;建议横屏。双人对战请用电脑键盘。

模式:
- **双人对战** — 本地两人同键盘
- **单人闯关** — 对战 CPU（←→ 调难度：简单/普通/困难）
- **观战模式** — CPU 互殴，看戏
- **在线对战** — 创建 4 位房间码,朋友远程加入;WebRTC 浏览器直连(信令走 PeerJS 公共云),帧同步保证双方画面一致
- **新手教程** — 5 课教学：移动 / 二段跳 / 三连击 / 冲刺躲避 / 技能

选人界面:`R` 随机选人,`Tab` 切换场景(NSH 实验室 / CMU Cut / Pittsburgh 夜景)。BO3,先胜两局。战斗中 `P` 暂停,`M` 静音,`Esc` 返回。

演出(Smash 风):开场 VS 对阵闪屏 → READY → FIGHT!;底部斜切血条板(白色残血滞后条 + 技能 CD 条 + 胜场菱标);命中按伤害缩放 hitlag + 受击震颤 + 白闪 + 星形冲击特效 + 冲击环 + 击退拖尾;挥拳弧光;重击镜头微推近;高速击飞火焰轨迹;放技能弹出招式名横幅 + 聚能线 + 残影;KO 终结慢镜 + 1.3× 戏剧变焦 + 暗角 + 放射聚焦线 + 翻滚吹飞 + 星星尾迹;胜利结算有旋转光辉与彩带。

## 操作

| | P1 | P2 |
|---|---|---|
| 移动 / 跳(可二段跳) | W A S D | ↑ ← ↓ → |
| 攻击(三连击) | F | . |
| 技能 | G | , |
| 冲刺(短无敌) | E | / |

## 角色 & 技能(代表作 → 技能)

| 角色 | 代表作 | 技能 |
|---|---|---|
| Guanya Shi 石冠亚 | Neural-Fly | 真实天气风洞:全场强风 + 自身悬浮 |
| Xiaoxuan Ma 马霄璇 | Virtual Marker / MotionBERT | 虚拟标记·动捕分身:镜像分身 |
| Eliot Xing | Rewarped | 时光反传:回溯 3 秒前位置与血量 |
| Chaoyi Pan 潘超一 | SPIDER | 蛛网重定向:蛛网减速 + 蜘蛛追击 |
| Zeji Yi | DIAL-MPC | 扩散退火·最优斩:多轨迹采样后瞬身斩 |
| Jin Cheng 程锦 | RAMBO | RAMBO·全身冲锋:机器狗冲撞 + 护盾 |
| Giri Anantharaman | Much Ado About Noising | 无噪生非:屏障墙 + 延迟冲击波 |
| Anoushka Alavilli | TinyMPC | 单片机蜂群:三架环绕无人机点射 |
| Wenli Xiao | AnyCar | 任意车·任意撞:遥控车折返冲撞 |
| Cunxi "Jimmy" Dai | CARD | 接触锚定·飞牌:三张扇形飞牌 |
| Alexis Baudron | 机器人穿衣 (FMVP) | 强制着装:布料缠绕减速牵引 |
| Tonghe Zhang 张同和 | ReinFlow | 噪声注流:八连追踪流弹,噪声渐退 |
| Lingxiao Guo | WANDA | 一演成界·高斯泼墨:泼墨结界 + 突进 |
| Angchen Xie 谢昂宸 | FADA | 少样本弹射:越弹越疼的对齐弹 |
| Yutong Liang | AM-Bench | 扰动抑制:受击自动反击 |
| Jia Xie 谢佳 | ENPIRE / RoboMaster | 自瞄哨兵·实机进化:射速进化炮塔 |
| Xinyao Qin | ContactMimic | 指哪贴哪:七连追踪贴靠音符 |
| Chenyuan Hu 胡宸源 | DP3 | 去噪陷阱:抛物陷阱,定身去噪 |
| Wen-Han Hsieh 謝文瀚 | Imperfect Sims | 虚实突进:虚影首突 + 真身再突 |
| Ishayu Nandy | FADA | 动力学对齐场:驻场减速 + 自我微调回血 |
| Yi Hu | DeformX / 仿生手 | 缆驱齿轮·仿生手:齿轮弹跳 + 小机器人 |

## 开发 / 测试

无构建步骤。22 位成员使用真实照片像素化头像(`js/portraits.js`,由 `python3 tools/make_portraits.py` 从本地照片生成低清像素版,原图不入库);`js/anime.js` 参数化动漫头像保留作兜底。
headless 测试(macOS 自带 jsc,无需 node):

```bash
./tools/run.sh tools/sim.js   # 注册校验 + 22 技能冒烟 + 231 场 CPU 循环赛
```
