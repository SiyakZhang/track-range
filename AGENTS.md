# AGENTS.md

本文件供修改本仓库的开发代理使用。面向玩家的说明、操作和改装数值放在 README.md。使用原生 ES 模块、Three.js 和 Rapier，保持现有项目结构。

## 修改入口

- boot.js 和 index.html 控制选关。进入关卡后才加载 main.js。保留试车场及已有任务的直接地址。
- rogue.js 负责种子生成、战区、选卡和等级。相同地图种子应生成相同地形和补给。修改障碍布局时，检查开场砖屏以及贯穿各区的通道。
- main.js 运行固定 60 Hz 物理、驾驶、伤害、战区推进及房主模拟。伤害、选卡、经验、补员和结算由房主处理；访客发送输入并渲染快照。新增状态时同时检查发送、接收、离房与重新加入。
- arcade.js 管理补给、主动防御及两名玩家各自的无人机。一次出勤绑定一辆目标，超时走坠落流程。等级取自本局经验。视觉效果走 effects.js，步兵补员走 infantry.js。
- battlefield.js 提供导航和地形，vehicle.js、bodywork.js、impressions.js 负责车模、外观和车辙。移除墙时同步移除画面和物理碰撞，并使 AI 路径重新计算。
- room.js 和 vite.config.js 处理房间及 WebSocket 转发。联机试玩需要支持该 WebSocket 的服务。保留 public/models/license.txt。

## 验证

安装锁文件依赖后运行 npm run build 与 npm test。浏览器用例依赖桌面 Chrome，会自行启动 Vite、创建页面并推进模拟。tests/crew.test.js 覆盖关卡、两名司机、无人机、驾驶与战场交互；tests/wrecks.test.js 检查残骸。数值、种子或互斥规则的修改也应复查 README 和卡面文案。

远征改装回归会在不同种子的浏览器战场里逐个选择全部合法的三卡顺序。测试依次检查能力、地图强化和三个战区的结算，并快进其余交火。保留单车和双车点名投送、双端实心工事移除、履带穿过缺口的独立用例。tests/rogue.test.js 另查种子通道、选卡互斥及双车成长状态。
