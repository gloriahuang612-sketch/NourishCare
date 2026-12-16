# NourishCare｜养老院午餐记录与复核

[English](../README.md) · [计算方法](methods.md) · [测试说明](testing.md)

NourishCare 是使用模拟餐盘记录的离线原型。管理者可以在周会前检查记录完整度，护工可以逐项记录摄入比例。网页和配套的 Codex Skill 共用一个计算引擎。

## 打开网页

[下载项目 ZIP](https://github.com/gloriahuang612-sketch/NourishCare/archive/refs/heads/main.zip)，解压后双击 `app/index.html`。不需要服务器、账号或联网。

- **This week** 显示全院 350 份午餐中有 224 份完整。点击某一天可筛选当天的餐盘。只有鸡肉和鳕鱼两组各自达到 70% 完整率后才显示摄入比较。
- **Log trays** 记录主菜、米饭和西兰花各吃掉多少。0% 表示确认没吃，空白表示未知。模拟编辑只保存在当前标签页的会话中，设备之间不共享。Reset demo 会恢复演示。
- **How it’s calculated** 展示营养来源、计算方法和 R01 的两餐示例。把滑块从 17 调到 18 个百分点，可观察估计误差如何改变比较结果。此例不能代表全院。

## 安装或单独运行 Skill

将 [nourishcare-review](../skills/nourishcare-review) 整个目录复制到目标项目的 `.agents/skills/` 下。在该项目新开 Codex 会话，输入以下请求。

> 请用 $nourishcare-review 检查模拟周报能否比较两道主菜，列出前三份待核对餐盘，并说明下一步该做什么。

也可以在仓库根目录直接运行，需 Python 3.9 及以上和 Node.js 18 及以上。

```sh
python3 skills/nourishcare-review/scripts/review.py --gaps 3
python3 skills/nourishcare-review/scripts/review.py --example R01 --points 17 18
```

Skill 读取打包的模拟数据或[规定格式的本地模拟 CSV](../skills/nourishcare-review/references/input.md)，不会读取网页会话里的改动。不得输入真实住户资料。完整率门槛和误差范围是原型设计假设。尚未进行真实养老院或临床验证。

作者 Gloria H。规划、实现与测试使用了 AI 辅助。原创部分采用 [MIT 许可](../LICENSE)，食品成分数据和字体的许可见[英文说明](../README.md#scope-and-credits)。
