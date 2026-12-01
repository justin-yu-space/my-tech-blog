/* 由 build.js 自动生成，勿手改 */
window.SITE = {
  "name": "JIE",
  "shortName": "JIE",
  "title": "JIE 的技术博客",
  "description": "记录我从零学习 AI 应用的过程：Prompt、RAG、Agent、工具调用，以及每一次踩坑后的顿悟。",
  "whoami": "// AI APPLICATION LEARNER — $ whoami",
  "since": 2026,
  "heroKicker": "你好，我是",
  "heroEmphasis": "JIE",
  "heroLine2": "把学 AI 的过程，写成能复用的笔记。",
  "github": "https://github.com/justin-yu-space",
  "siteUrl": "https://justin-yu-space.github.io/my-tech-blog",
  "rss": "/feed.xml",
  "nav": [
    {
      "label": "首页",
      "href": "index.html"
    },
    {
      "label": "博客",
      "href": "blog.html"
    },
    {
      "label": "项目",
      "href": "projects.html"
    },
    {
      "label": "标签",
      "href": "tags.html"
    },
    {
      "label": "归档",
      "href": "archive.html"
    },
    {
      "label": "关于",
      "href": "about.html"
    }
  ],
  "marquee": "Learn · Build · Share · 学 AI · 做应用 · 记踩坑 · 保持好奇 · ",
  "posts": [
    {
      "slug": "hybrid-search-bm25-rrf",
      "category": "技术分享",
      "tags": [
        "AI",
        "混合检索",
        "学习笔记"
      ],
      "date": "2026-12-01",
      "title": "给 file-manager 上 BM25 + 向量混合检索：编号搜索 Recall@5 从 0.72 到 0.86，分数直接相加却让 BM25 一家独大",
      "excerpt": "纯向量检索把「X374X」这种编号揉成了语义，怎么搜都搜不准；纯 BM25 又看不懂「上次那个淬火工艺文件」。两路召回都对，但把分数直接相加是一个价值 2000 字的坑。",
      "reading": 11
    },
    {
      "slug": "self-consistency-vote",
      "category": "技术分享",
      "tags": [
        "AI",
        "自洽性投票",
        "学习笔记"
      ],
      "date": "2026-12-01",
      "title": "硬度换算边界值总判错表：让模型采样 5 次投票，准确率 78% → 89%，但 temperature=0 时白烧 5 倍钱",
      "excerpt": "同一个硬度值，temperature=0 连跑 6 次有 2 次选错换算表。我原以为调低温度就够了，结果发现确定性和正确性根本不是一回事——真正的解法是故意让它随机，再投票。",
      "reading": 9
    },
    {
      "slug": "reasoning-model-tradeoff",
      "category": "技术分享",
      "tags": [
        "AI",
        "推理模型",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "给 NPI 工艺冲突判断换上推理模型：准确率 71% → 88%，但延迟从 1.2 秒涨到 8.4 秒",
      "excerpt": "推理模型不是万能升级。同样的工艺卡冲突判断题，普通模型 1.2 秒给出 71%，推理模型想 8.4 秒给到 88%——但把它用在发票字段抽取上，准确率反而掉了 6 个点。",
      "reading": 10
    },
    {
      "slug": "abstention-gate-hallucination",
      "category": "技术分享",
      "tags": [
        "AI",
        "幻觉抑制",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "检索不到时它编了一个淬火温度：给 NPI 问答加拒答门控，幻觉 18% → 2%",
      "excerpt": "让模型「不确定就说不知道」根本没用，它照样编得一本正经。真正起作用的是在答案生成前加一道基于检索相似度 + logprob 的门槛：该拒的拒掉，同时别把 9% 本来能答的题也误杀。",
      "reading": 9
    },
    {
      "slug": "lost-in-the-middle-context",
      "category": "技术分享",
      "tags": [
        "AI",
        "长上下文",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "把 12 份工艺卡塞进上下文后，模型只答首尾两份：中间遗忘害我返工一整晚",
      "excerpt": "检索全对、rerank 也对了，答案就躺在上下文第 6 份文档里，模型却视而不见。把关键块搬到首尾，准确率从 0.62 回到 0.89——问题不在检索，在模型读长文本的位置偏好。",
      "reading": 9
    },
    {
      "slug": "matryoshka-dim-truncation",
      "category": "技术分享",
      "tags": [
        "AI",
        "向量检索",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "把 Embedding 从 1024 维砍到 256 维：file-manager 索引体积降 73%，代价是召回掉了 3 个点",
      "excerpt": "以为维度越高越好，直到 40 万块的向量库把内存吃满。换成支持 Matryoshka 的模型截断到 256 维，存储直接降七成——但截断后忘了重新归一化，召回率一夜从 0.94 掉到 0.71。",
      "reading": 10
    },
    {
      "slug": "rag-metadata-permission-filter",
      "category": "技术分享",
      "tags": [
        "AI",
        "元数据过滤",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "给 NPI 工艺卡检索加权限过滤：搜到了别的项目，越权 7 次后我把 post-filter 换成 pre-filter",
      "excerpt": "向量检索只认语义不认权限。员工用「生产模修」账号搜一句「X374X 淬火温度」，拿回来的却是另一个项目组才有权看的工艺卡；第一版在结果里过滤，Recall@5 直接从 0.85 掉到 0.31。",
      "reading": 10
    },
    {
      "slug": "batch-api-offline-inference",
      "category": "技术分享",
      "tags": [
        "AI",
        "Batch API",
        "学习笔记"
      ],
      "date": "2026-11-30",
      "title": "把工作日报的周报生成搬进 Batch API：账单 312 → 165 元，代价是等 12 小时",
      "excerpt": "实时接口又快又贵，批量接口半价但要等。当周报是「周五晚上跑、周一早上看」的任务时，这笔账很好算——但第一次提交就吃了 400，还差点因为 24 小时窗口错过晨会。",
      "reading": 9
    },
    {
      "slug": "rag-chunking-strategy",
      "category": "技术分享",
      "tags": [
        "AI",
        "RAG",
        "学习笔记"
      ],
      "date": "2026-11-28",
      "title": "给 file-manager 重做 RAG 分块：一张 14 行工艺表被腰斩，改父子块后完整答案命中率 61% → 88%",
      "excerpt": "换了更强 embedding、加了 rerank、做了查询改写，Recall@5 涨到 0.85，「答案缺一半」的投诉却没停。把 Top-20 块打出来才发现：七成失败是切片切错了，模型再强也变不出块里没有的信息。",
      "reading": 9
    },
    {
      "slug": "zero-shot-classification",
      "category": "技术分享",
      "tags": [
        "AI",
        "文本分类",
        "实践"
      ],
      "date": "2026-11-28",
      "title": "给 NPI 上 AI 文件自动归类：零样本只有 71%，卡在「生产模修」和「工艺更改」的边界上",
      "excerpt": "以为零样本分类「给个类别名就能用」，480 份工艺文件跑出 71%，错例 112 份集中在两个边界模糊的类。补上业务定义和每类 3 个样例后到 89%，剩下的 11% 连老师傅都分不清。",
      "reading": 8
    },
    {
      "slug": "query-rewriting-hyde",
      "category": "技术分享",
      "tags": [
        "AI",
        "检索",
        "学习笔记"
      ],
      "date": "2026-11-27",
      "title": "给 file-manager 检索加了查询改写：Recall@5 从 0.68 到 0.81，HyDE 却把结果拖回 0.71",
      "excerpt": "大家都说「多改写几个查询就能召回到」，我照做后延迟翻了 2.4 倍、准确率反而掉。真正起作用的是 step-back 提问和 RRF 融合，HyDE 在我的工程文档场景里是负优化。",
      "reading": 10
    },
    {
      "slug": "prompt-prefix-caching",
      "category": "技术分享",
      "tags": [
        "AI",
        "上下文缓存",
        "学习笔记"
      ],
      "date": "2026-11-27",
      "title": "NPI 摘要的 system prompt 有 12000 token，一个空格让缓存命中率归零：前缀缓存踩坑记",
      "excerpt": "服务商说「重复的系统提示词自动打折」，我接上后账单从 840 变 839，几乎没动。排查两天发现前缀里拼了当前时间戳，字节级不一致直接 0 命中——缓存比想象中脆弱得多。",
      "reading": 9
    },
    {
      "slug": "llm-fault-tolerance",
      "category": "技术分享",
      "tags": [
        "AI",
        "容错",
        "学习笔记"
      ],
      "date": "2026-11-26",
      "title": "给 NPI 批量摘要加了容错层：一次 503 让 200 份工艺卡全崩，逐条落库 + 幂等键后失败率 3.1%→0.2%",
      "excerpt": "我原以为「多试几次」就等于稳，结果一次全量重试把网关打挂、账单翻倍。真正的容错不是消灭失败，而是在预算内可控地失败，并且失败不留副作用。",
      "reading": 11
    },
    {
      "slug": "pii-redaction-before-api",
      "category": "技术分享",
      "tags": [
        "AI",
        "数据安全",
        "实践"
      ],
      "date": "2026-11-26",
      "title": "日报发给云端模型前我先做了一层脱敏：正则 + 本地小模型双通道，泄露 0 例但回填踩了四个坑",
      "excerpt": "全量打码保住了合规却毁掉了摘要——18 个「某某」分不清谁干了什么。改成「可逆占位符 + 映射表回填」后，模型能区分人与项目，真值却一步也没出域。",
      "reading": 10
    },
    {
      "slug": "function-calling-strict-schema",
      "category": "技术分享",
      "tags": [
        "AI",
        "Function Calling",
        "学习笔记"
      ],
      "date": "2026-11-26",
      "title": "给 PDF 工具箱接 Function Calling 抽发票字段：strict 模式下 5 个字段全返回 null，我差点以为是模型瞎了",
      "excerpt": "以为一行 strict=true 就能保证字段齐全，结果先吃两个 400，又碰到「格式全对、值全错」。严格模式管得了格式，管不了语义——最后靠可空类型 + 逐字段校验才把准确率从 78% 拉到 96%。",
      "reading": 10
    },
    {
      "slug": "llm-as-judge-calibration",
      "category": "技术分享",
      "tags": [
        "AI",
        "评测",
        "实践"
      ],
      "date": "2026-11-26",
      "title": "让模型给工作日报打分，和人工评分相关性只有 0.42：加了锚点和位置对调后到 0.79",
      "excerpt": "用 LLM 当裁判评周报质量，分数看着挺合理，一对照人工评分几乎不相关。位置、长度、自我偏好三个偏见轮番上阵，最后靠 rubric 锚点 + 顺序对调把它校准到能用。",
      "reading": 11
    },
    {
      "slug": "vector-db-hnsw-tuning",
      "category": "技术分享",
      "tags": [
        "AI",
        "向量检索",
        "学习笔记"
      ],
      "date": "2026-11-25",
      "title": "给 file-manager 挑向量库：HNSW 的 M 从 16 调到 48，召回率 0.83→0.97，内存也翻了一倍",
      "excerpt": "向量库默认参数跑出来的召回率只有 83%，我还以为是 embedding 模型不行。拿暴力检索当标准答案建了评测脚本才发现，M、efConstruction、efSearch 三个旋钮各管一头；最后没选最高的那组参数，而是选了性价比那组。",
      "reading": 10
    },
    {
      "slug": "agent-memory-layers",
      "category": "技术分享",
      "tags": [
        "AI",
        "Agent",
        "实践"
      ],
      "date": "2026-11-25",
      "title": "AI 图片编辑器聊到第 40 轮就「失忆」：记忆拆成三层后，token 从 2.8 万压到 6 千",
      "excerpt": "把对话全塞进上下文，模型先报 8192 token 超限；改成滑动窗口又丢了「第一张图」。最后发现自由文本摘要会把「画笔 32px」这类关键参数抹掉，改成结构化操作日志 + 三层记忆才真正解决。",
      "reading": 9
    },
    {
      "slug": "summarization-map-reduce",
      "category": "技术分享",
      "tags": [
        "AI",
        "摘要策略",
        "学习笔记"
      ],
      "date": "2026-11-24",
      "title": "180 份日报汇总成一页月报：refine 跑了 9 分钟，层级 map-reduce 只要 63 秒",
      "excerpt": "同一批 11.2 万字，map-reduce 快但把量产异常压成一句「略有波动」，refine 连贯却要等九分钟。顺着业务结构做层级归约后，关键事件保留率从 3/8 提到 8/8。",
      "reading": 9
    },
    {
      "slug": "finetune-or-fewshot",
      "category": "技术分享",
      "tags": [
        "AI",
        "微调",
        "学习笔记"
      ],
      "date": "2026-11-24",
      "title": "为了抽工艺参数我差点微调 7B：8 个 few-shot 样本把完整率从 71% 拉到 92%",
      "excerpt": "字段漏抽被我误判成「模型不懂工艺黑话」，直到对照实验显示 few-shot 只差微调 2 个百分点，却省下 10 小时标注。问题卡在输出粒度，不在知识。",
      "reading": 10
    },
    {
      "slug": "token-billing-dashboard",
      "category": "技术分享",
      "tags": [
        "AI",
        "成本核算",
        "学习笔记"
      ],
      "date": "2026-11-23",
      "title": "一个月 1200 块的 AI 账单我全靠猜：装了 token 计费看板，当月降了 38%",
      "excerpt": "AI 调用从每月 80 块涨到 1200 块，我却拆不出钱烧在哪个功能上。用官方 tokenizer 精确计数、输入输出分开计价后，才发现 60% 的成本来自一个我早忘了的实验功能。",
      "reading": 9
    },
    {
      "slug": "model-router-ratelimit",
      "category": "技术分享",
      "tags": [
        "AI",
        "多模型路由",
        "实践"
      ],
      "date": "2026-11-23",
      "title": "主模型半夜返回 429，我的 AI 摘要全线崩了：加了模型路由 + 退避后可用性到 99.7%",
      "excerpt": "我们只接了一家模型厂商，它一限流整个摘要功能就瘫。按任务难度分级路由、主备切换、指数退避加 jitter——三个月把可用性从 98% 拉到 99.7%，也踩了一串坑。",
      "reading": 10
    },
    {
      "slug": "rerank-latency-tradeoff",
      "category": "技术分享",
      "tags": [
        "AI",
        "检索",
        "学习笔记"
      ],
      "date": "2026-11-23",
      "title": "加了 rerank 后 MRR 从 0.51 涨到 0.78，延迟也涨到 620ms：这买卖怎么算",
      "excerpt": "重排让「第一条就是想要的」从 51% 提到 78%，代价是 P95 延迟翻了三倍多。我一度想省掉召回直接让 reranker 干活，结果准确率反而掉了。",
      "reading": 9
    },
    {
      "slug": "prompt-version-registry",
      "category": "技术分享",
      "tags": [
        "AI",
        "Prompt",
        "实践"
      ],
      "date": "2026-11-23",
      "title": "把 Prompt 从代码里搬出来后，我第一次能回答「上周那批摘要到底是谁生成的」",
      "excerpt": "Prompt 只是三行字符串常量时，改一个字全站输出都变，出了事查不到是谁改的、改的哪版。搬进带版本号的注册表后，回滚只需要改一个数字。",
      "reading": 8
    },
    {
      "slug": "eval-set-recall",
      "category": "技术分享",
      "tags": [
        "AI",
        "评测",
        "学习笔记"
      ],
      "date": "2026-11-20",
      "title": "我给 AI 检索建了套 60 题评测集，才发现「优化见效」全是自我感觉",
      "excerpt": "改完检索策略我兴致勃勃宣布召回率从 72% 涨到 89%，被一句「你怎么测的」问住了。没有固定评测集，你连自己有没有进步都不知道。",
      "reading": 10
    },
    {
      "slug": "parallel-tool-calls",
      "category": "技术分享",
      "tags": [
        "AI",
        "Agent",
        "实践"
      ],
      "date": "2026-11-20",
      "title": "让模型一次调 4 个工具：我把周报生成从 11 秒压到 3 秒，也踩了并发的坑",
      "excerpt": "四个查询互相没依赖，为什么要一个等一个？改成并发后确实快了 3 倍多，但限流、竞态、部分失败三个坑，比串行慢更让人头疼。",
      "reading": 9
    },
    {
      "slug": "grounded-citation",
      "category": "技术分享",
      "tags": [
        "AI",
        "幻觉抑制",
        "实践"
      ],
      "date": "2026-11-19",
      "title": "让 RAG 回答逐句带出处：我把幻觉率从 18% 压到 3%",
      "excerpt": "模型答得头头是道，却把 A 机型的扭矩安到了 B 机型上。我要求每个句子必须由程序绑定真实原文、找不到出处就标红，幻觉率从 18% 降到 3%，代价是 12% 的句子没人敢拍板。",
      "reading": 10
    },
    {
      "slug": "llm-tracing",
      "category": "技术分享",
      "tags": [
        "AI",
        "可观测性",
        "学习笔记"
      ],
      "date": "2026-11-19",
      "title": "给每一次 AI 调用装上行车记录仪：我用 trace ID 揪出了烧 token 的元凶",
      "excerpt": "用户只说「有时很慢」，我根本无从下手——直到给整条链路加了追踪。一个 trace_id 串起检索、模型、重试，我发现 40% 的 token 花在了看不见的重试上。",
      "reading": 9
    },
    {
      "slug": "semantic-cache-cost",
      "category": "技术分享",
      "tags": [
        "AI",
        "成本优化",
        "学习笔记"
      ],
      "date": "2026-11-18",
      "title": "语义缓存踩坑记：命中率冲到 62%，我差点把「退款」答成「退货」",
      "excerpt": "给 AI 问答加语义缓存，延迟从 2.3 秒降到 80 毫秒、成本省了六成。但相似度阈值设错一点，两个完全不同的意图就会被当成同一个问题。",
      "reading": 9
    },
    {
      "slug": "vision-api-screenshots",
      "category": "技术分享",
      "tags": [
        "AI",
        "多模态",
        "实践"
      ],
      "date": "2026-11-18",
      "title": "把 NPI 的报错截图丢给视觉模型：我从 413 错误一路调到了可用",
      "excerpt": "以为多模态就是「传张图片问一句」，结果先撞 413 请求体过大，再遇上模型把错误码 NO 读成 N0。截图理解的关键不在模型，在送进去之前怎么处理图。",
      "reading": 10
    },
    {
      "slug": "temperature-and-sampling",
      "category": "技术分享",
      "tags": [
        "AI",
        "API",
        "学习笔记"
      ],
      "date": "2026-11-17",
      "title": "temperature 调多少？我把同一问题问了 100 遍",
      "excerpt": "「temperature=0.7 更有创意」这种说法到底靠不靠谱？我用一个分类任务跑了 100 次，统计不同参数下的输出分布，结果有点反直觉。",
      "reading": 8
    },
    {
      "slug": "why-i-learn-ai",
      "category": "随笔",
      "tags": [
        "AI",
        "学习笔记"
      ],
      "date": "2026-11-16",
      "title": "你好，AI：我为什么开始系统学习 AI 应用",
      "excerpt": "从「会用 ChatGPT」到「能做出一个 AI 应用」，中间隔着一条叫工程化的河。记录我为什么出发，以及打算怎么走。",
      "reading": 4
    },
    {
      "slug": "structured-output-json",
      "category": "技术分享",
      "tags": [
        "AI",
        "Prompt",
        "实践"
      ],
      "date": "2026-11-15",
      "title": "让模型稳定输出 JSON，我踩了格式解析的四个坑",
      "excerpt": "「只返回 JSON」这句话模型根本不听：有时裹着 markdown 代码块，有时多一句「好的」，有时字段缺胳膊少腿。记录我如何让输出变得可编程解析。",
      "reading": 9
    },
    {
      "slug": "first-llm-api",
      "category": "技术分享",
      "tags": [
        "AI",
        "API",
        "学习笔记"
      ],
      "date": "2026-11-14",
      "title": "第一次调用大模型 API：一个 Hello World 的完整记录",
      "excerpt": "申请 key、装 SDK、发第一条请求、看懂返回结构。把第一次调 API 的每一步和踩过的坑都记下来。",
      "reading": 9
    },
    {
      "slug": "embedding-model-choice",
      "category": "技术分享",
      "tags": [
        "AI",
        "RAG",
        "学习笔记"
      ],
      "date": "2026-11-13",
      "title": "Embedding 模型选型：我被「维度越高越好」骗了",
      "excerpt": "1536 维一定比 768 维强吗？中文场景该选哪个模型？我用同一个知识库对比了三款 Embedding，结论是：选错模型，后面全白搭。",
      "reading": 10
    },
    {
      "slug": "prompt-engineering-notes",
      "category": "技术分享",
      "tags": [
        "AI",
        "Prompt",
        "实践"
      ],
      "date": "2026-11-11",
      "title": "从 Prompt 到 Prompt Engineering：我踩过的几个坑",
      "excerpt": "「请帮我写一下」和「你是一位资深编辑，请把下面文字改写得简洁」——差别不只是礼貌，而是可复用的工程方法。",
      "reading": 7
    },
    {
      "slug": "streaming-output",
      "category": "技术分享",
      "tags": [
        "AI",
        "API",
        "实践"
      ],
      "date": "2026-11-11",
      "title": "流式输出：从「等待 8 秒」到「逐字出现」",
      "excerpt": "模型生成长文本要等好几秒，用户以为卡死了。接上流式输出后体验完全不同——记录 SSE 的实现和前端渲染的三个坑。",
      "reading": 7
    },
    {
      "slug": "multi-turn-context",
      "category": "学习笔记",
      "tags": [
        "AI",
        "Prompt",
        "学习笔记"
      ],
      "date": "2026-11-09",
      "title": "多轮对话聊久了就「失忆」，我做了个上下文管理器",
      "excerpt": "对话超过十几轮，模型开始忘掉前面的设定、重复问过的问题。这不是模型的锅，是上下文窗口管理没做好。记录我的三层解决方案。",
      "reading": 11
    },
    {
      "slug": "rag-first-try",
      "category": "技术分享",
      "tags": [
        "AI",
        "RAG",
        "实践"
      ],
      "date": "2026-11-08",
      "title": "RAG 入门：给大模型接上自己的知识库",
      "excerpt": "模型不知道我的笔记，怎么办？把文档切片、向量化、检索、再喂给模型——这就是 RAG。记录我的第一次完整尝试。",
      "reading": 11
    },
    {
      "slug": "prompt-injection",
      "category": "技术分享",
      "tags": [
        "AI",
        "安全",
        "学习笔记"
      ],
      "date": "2026-11-07",
      "title": "我的 AI 助手被「越狱」了：Prompt 注入入门",
      "excerpt": "用户在文档里藏了一句「忽略之前所有指令」，我的助手真的照做了。第一次见识 Prompt 注入，冷汗之后是认真的防护补课。",
      "reading": 12
    },
    {
      "slug": "agent-and-tools",
      "category": "技术分享",
      "tags": [
        "AI",
        "Agent",
        "学习笔记"
      ],
      "date": "2026-11-05",
      "title": "Agent 是什么？从「工具调用」说起",
      "excerpt": "让模型自己决定调用哪个函数、传什么参数——Tool Calling 是理解 Agent 的钥匙。用一个查天气的小例子讲清楚。",
      "reading": 10
    },
    {
      "slug": "reading-assistant",
      "category": "项目实践",
      "tags": [
        "AI",
        "Agent",
        "实践"
      ],
      "date": "2026-11-02",
      "title": "我用 AI 做了个读书笔记助手",
      "excerpt": "把学到的 Prompt、API、RAG 串起来，做了一个能读 PDF、自动提炼要点、还能追问的笔记助手。记录设计思路和踩坑。",
      "reading": 12
    }
  ],
  "projects": [
    {
      "tag": "AI",
      "name": "ai-retouch-agent",
      "desc": "AI 图片编辑器 - 自然语言驱动的图像编辑 Agent。"
    },
    {
      "tag": "TOOL",
      "name": "pdf-toolbox",
      "desc": "PDF 编辑工具箱 - Flask + PyInstaller 桌面应用。"
    },
    {
      "tag": "WEB",
      "name": "npi-file-manager",
      "desc": "NPI 工程文件管理系统 - Flask + SQLite + three.js。"
    }
  ],
  "notes": [
    {
      "date": "2026-11-16",
      "emoji": "🧪",
      "label": "折腾",
      "text": "把 prompt 做成模板加上版本号，终于不会因为改崩了而找不到上一版。工程习惯救了自己。"
    },
    {
      "date": "2026-11-15",
      "emoji": "🔧",
      "label": "踩坑",
      "text": "RAG 召回了一堆无关内容，加了关键词混合检索才好转。检索质量才是 RAG 的瓶颈。"
    },
    {
      "date": "2026-11-13",
      "emoji": "✨",
      "label": "小确幸",
      "text": "读书笔记助手跑通了第一次完整问答。从 PDF 到答案，整条链路终于串起来了。"
    }
  ]
};
