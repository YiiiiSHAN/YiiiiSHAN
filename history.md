# 最后一轮对话，什么时候会被压缩？

在 Aider v0.86.1 中，给历史消息分配 100 个 token 的预算。如果最后一轮问答恰好占 50 个，能原样保留吗？

**只看总数，判断不了。** 下面这个例子里，最后两条加起来有 50 个 token 时可以保留；最后一条单独达到 50 时，两条都进入摘要。

## 实验

给 [ChatSummary](https://github.com/Aider-AI/aider/blob/v0.86.1/aider/history.py#L27-L97) 输入 4 轮交替问答，编号 1 到 8。前 6 条各计 15 个 token，改变最后两条的计数。固定摘要为 5 个 token，让测试只观察切分逻辑。

| 第 7 条（问） | 第 8 条（答） | 合计 | 输出中保留原文的消息 |
| ---: | ---: | ---: | --- |
| 1 | 48 | 49 | 7、8 |
| 1 | 49 | 50 | 7、8 |
| 1 | 50 | 51 | 无 |
| 1 | 51 | 52 | 无 |
| 25 | 25 | 50 | 7、8 |

## 关键在两步的顺序

1. [从末尾往前选](https://github.com/Aider-AI/aider/blob/v0.86.1/aider/history.py#L48-L57)。累计值必须严格小于预算的一半。对于 1＋49，先选中第 8 条，再加第 7 条就等于 50，于是停下。
2. [移动切分点](https://github.com/Aider-AI/aider/blob/v0.86.1/aider/history.py#L59-L64)。此时待摘要部分以提问结束，代码把第 7 条也移回保留区，让待摘要部分以回答结束。于是整轮都留下了。

若第 8 条本身就是 50，第一步一条也选不中。此时待摘要部分已经以回答结束，第二步不会移动切分点。

**工程启示**　评估对话记忆时，可以同时记录整轮长度、末条长度和原文保留率。比如第 7 条包含一段必须精确复用的文件路径，就值得单独测它在摘要后能否被正确找回。

## 复现

下载 [history_probe.py](./history_probe.py)，使用 Python 3.9 或更高版本，无需 API 密钥或第三方依赖。

```bash
python3 history_probe.py
```

默认从 GitHub 下载指定版本的单个源文件。也可以把本地 v0.86.1 源文件路径作为参数，使用 LF 换行。

```bash
python3 history_probe.py /path/to/aider/history.py
```

脚本校验 SHA-256 后仅加载 ChatSummary 类，替换计数器与摘要生成方法，运行原始切分逻辑并检查五组预期值。以上结果用本地源文件模式验证。

**范围**　这是构造的边界测试。真实分词、摘要质量、上下文窗口和递归压缩都会影响实际结果。原文未保留不代表信息一定丢失，也不足以判定存在缺陷。

由 AI 辅助编写与测试。上游源码归 [Aider](https://github.com/Aider-AI/aider/tree/v0.86.1) 项目所有。


## 如何判断复现成功

离线运行前，先保存 [v0.86.1 的原始文件](https://raw.githubusercontent.com/Aider-AI/aider/v0.86.1/aider/history.py) 为 `history.py`，与脚本放在同一目录。运行 `python3 history_probe.py history.py`。

预期输出如下，五行都出现且退出码为 0 才表示全部通过。

```text
last pair = 1 + 48 | verbatim IDs = ['7', '8']
last pair = 1 + 49 | verbatim IDs = ['7', '8']
last pair = 1 + 50 | verbatim IDs = []
last pair = 1 + 51 | verbatim IDs = []
last pair = 25 + 25 | verbatim IDs = ['7', '8']
```

如果出现 `Unexpected source`，请确认下载的是原始 Python 文件、版本为 v0.86.1，并检查编辑器是否把 LF 转成了 CRLF。请保留哈希校验，脚本会执行源文件中的类定义。
