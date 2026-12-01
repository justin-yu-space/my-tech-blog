/* ============================================================
 * config.js —— 全站唯一内容源
 * 改博客只需要动这个文件：署名、简介、导航、文章、短记。
 * 纯静态，无需构建；file:// 双击打开即可运行。
 *
 * 【署名】JIE。改 name / shortName / title / heroEmphasis
 * 即可全局更新导航、页脚、Hero 与各页标题。
 * ============================================================ */

window.SITE = {
  /* ---- 站点身份 ---- */
  name: "JIE",
  shortName: "JIE",
  title: "JIE 的技术博客",
  description: "记录我从零学习 AI 应用的过程：Prompt、RAG、Agent、工具调用，以及每一次踩坑后的顿悟。",
  whoami: "// AI APPLICATION LEARNER — $ whoami",
  since: 2026,
  heroKicker: "你好，我是",
  heroEmphasis: "JIE",
  heroLine2: "把学 AI 的过程，写成能复用的笔记。",
  github: "https://github.com/justin-yu-space",
  /* 线上正式域名：用于 canonical / OG / sitemap / RSS。改这里后跑一次 node build.js */
  siteUrl: "https://justin-yu-space.github.io/my-tech-blog/",
  rss: "/feed.xml",

  /* ---- 顶部导航 ---- */
  nav: [
    { label: "首页", href: "index.html" },
    { label: "博客", href: "blog.html" },
    { label: "项目", href: "projects.html" },
    { label: "标签", href: "tags.html" },
    { label: "归档", href: "archive.html" },
    { label: "关于", href: "about.html" }
  ],

  /* ---- 跑马灯文案（单条）---- */
  marquee: "Learn · Build · Share · 学 AI · 做应用 · 记踩坑 · 保持好奇 · ",

  /* ---- 文章数据 ---- */
  posts: [
    {
      slug: "hybrid-search-bm25-rrf",
      category: "技术分享",
      tags: ["AI", "混合检索", "学习笔记"],
      date: "2026-12-01",
      title: "给 file-manager 上 BM25 + 向量混合检索：编号搜索 Recall@5 从 0.72 到 0.86，分数直接相加却让 BM25 一家独大",
      excerpt: "纯向量检索把「X374X」这种编号揉成了语义，怎么搜都搜不准；纯 BM25 又看不懂「上次那个淬火工艺文件」。两路召回都对，但把分数直接相加是一个价值 2000 字的坑。",
      reading: 11,
      content: `
        <p>file-manager 的全局检索一直有个说不清的别扭：搜「淬火工艺卡」这类自然语言描述，向量检索很准；但用户真正在用的搜索词，一半以上是「X374X」「NPI-2024-087」这种编号和精确文件名，这时候向量检索就像近视眼——它把编号当成普通 token 揉进语义空间，返回一堆「看起来相关」的文件，真正那份却排在第 8 位。我统计了 300 条真实查询日志，纯向量检索的 Recall@5 只有 0.72，纯 BM25 在这些编号查询上能到 0.9，但换成语义查询又掉到 0.61。结论很直白：不是换模型能解决的，得两路一起上。</p>
        <h2>第一版：把两路分数加权相加，结果 BM25 一家独大</h2>
        <p>我最自然的想法是各取 0.5 权重相加。BM25 分数轻易到 8 到 20，cosine 相似度挤在 0.7 到 0.95，量级差了一个数量级——加权相加的结果几乎等于只看 BM25，语义那一路形同虚设。实测混合后的 Recall@5 是 0.73，比纯 BM25 还低。这个坑的根源不是权重没调好，而是两路分数根本不在同一个尺度上，调权重只是治标。</p>
        <h2>改用 RRF：只看排名，不看分数</h2>
        <p>RRF（Reciprocal Rank Fusion）绕开了尺度问题：它把每路结果的排名取倒数相加，分数多少完全不重要。我用的公式是 <code>score(d) = sum(1 / (k + rank_i(d)))</code>。k 是平滑常数，越大越重视长尾、越小越只看头部。我扫了 k=5、20、60 三档，k=60 时 MRR 只有 0.63，因为第 10 名和第 1 名被拉得太近；k=20 时 MRR 到 0.79，成了最终选择。</p>
        <pre><code>def rrf_fuse(bm25_hits, vec_hits, k=20):
    """两路召回按排名融合，与分数尺度无关。"""
    scores = {}
    for rank, doc_id in enumerate(bm25_hits, start=1):
        scores[doc_id] = scores.get(doc_id, 0) + 1.0 / (k + rank)
    for rank, doc_id in enumerate(vec_hits, start=1):
        scores[doc_id] = scores.get(doc_id, 0) + 1.0 / (k + rank)
    return sorted(scores, key=scores.get, reverse=True)</code></pre>
        <h2>第二个坑：中文分词让 BM25 整路归零</h2>
        <p>换上 RRF 后 BM25 那一路却经常返回空。查下来是分词：检索引擎默认按空格切词，「淬火工艺卡」被当成一整个 token，而库里文件名是「X374X_淬火_工艺卡_v3.pdf」，两边对不上。接上 jieba 的 <code>cut_for_search</code> 模式后召回恢复正常。还有一个反直觉的点：编号「X374X」必须作为一个整体 token 保留，不能切开，所以我在分词器里加了一条正则白名单，形如 <code>[A-Z]+[0-9]+</code> 的编号原样保留。这一条让编号查询的 Recall@5 又涨了 5 个点。</p>
        <h2>结果和代价</h2>
        <p>最终混合检索在 300 条标注查询上 Recall@5 到 0.86、MRR 0.79，比两路各自最好的 0.72 高出一截。代价是延迟：单路 180 毫秒变双路并发 240 毫秒，加 RRF 融合后 260 毫秒。我试过两路串行，延迟直接翻倍到 420 毫秒，改成并发后才压住。索引体积也涨了——同一批 40 万块文本同时建 BM25 倒排和向量索引，磁盘多了 1.8 GB。</p>
        <h2>结论</h2>
        <p>混合检索的价值不在于「两个模型比一个准」，而在于两路召回的误差是互补的：向量擅长语义、BM25 擅长字面编号，融合后互相兜底。真正的技术要点只有两条：别把不同尺度的分数相加，用 RRF 这种基于排名的方法；中文场景一定要单独处理分词和编号白名单，否则 BM25 那一路会静默失效。下次遇到「检索不准」，我会先看两路各自的召回，再决定是提模型还是补融合——大多数时候问题出在融合策略，不在模型。</p>
      `
    },
    {
      slug: "self-consistency-vote",
      category: "技术分享",
      tags: ["AI", "自洽性投票", "学习笔记"],
      date: "2026-12-01",
      title: "硬度换算边界值总判错表：让模型采样 5 次投票，准确率 78% → 89%，但 temperature=0 时白烧 5 倍钱",
      excerpt: "同一个硬度值，temperature=0 连跑 6 次有 2 次选错换算表。我原以为调低温度就够了，结果发现确定性和正确性根本不是一回事——真正的解法是故意让它随机，再投票。",
      reading: 9,
      content: `
        <p>Excel 硬度换算工具的 AI 助手负责一件很窄的事：用户丢进来一个「HB 值 241」，它判断该查非合金钢表还是工模具钢表。听起来简单，但边界值上老是翻车。我抽了 200 条边界样本，单次调用（temperature=0）的准确率只有 78%，而且错得很有规律——同一个输入，隔几分钟重跑有时就对了。这不是随机噪声，是模型在边界上的概率分布本来就很平，确定性的解码只是把某一个偶然的 argmax 固定了下来。这篇记下我用自洽性投票（self-consistency）把准确率拉到 89% 的过程，以及三个让我多花一天的实验。</p>
        <h2>为什么 temperature=0 反而是坑</h2>
        <p>第一反应是把 temperature 压到 0，觉得「确定性 = 稳定 = 正确」。跑完 6 次一模一样的结果中有 2 次是错的——确定性只是把错误固定下来。正确做法是反过来：把 temperature 提到 0.7，让模型对同一道题采样 5 次，看哪张表得票最多。边界值上，5 次里有 3 次落在正确表上，多数投票就把它捞回来了。这里的关键认知是：确定性保证的是可复现，不是正确；当模型自己都不确定时，多采几次、看分布，比锁定一次输出可靠。</p>
        <h2>踩坑一：平局怎么破</h2>
        <p>5 次采样经常出现 2:2:1 的平局，简单多数会随机挑一张表。我试了两个办法：一是用每个 answer 的平均 logprob 加权，二是固定优先规则（偏向更保守的非合金钢表）。加权投票把准确率又提了 3 个点，但要注意 logprob 在不同 token 长度上不可比——短答案天然概率高，所以要在 token 数上做长度归一。这个细节让我 debug 了大半天，因为不归一时模型几乎永远选最短的那张表名。</p>
        <pre><code>def self_consistent_answer(question, n=5, temperature=0.7):
    from collections import defaultdict
    votes = defaultdict(float)
    for _ in range(n):
        r = call_llm(
            prompt=question,
            temperature=temperature,
            top_p=0.95,
            logprobs=True,
        )
        ans = r["text"].strip()
        # logprob 按 token 数归一，避免短答案天然占优
        votes[ans] += r["avg_logprob"] / max(1, r["token_count"])
    return max(votes, key=votes.get)</code></pre>
        <h2>踩坑二：投票会放大系统性偏差</h2>
        <p>最危险的坑是：如果 prompt 本身有偏见，5 次采样会一起错，投票反而让模型「更自信地错」。我把「HB 241」的提示写成「这是常见的非合金钢」，结果 5 次里有 4 次选非合金钢表——投票把一句诱导放大成了压倒性多数。解法是让 5 次采样用不同措辞的 prompt（同义改写问题、交换选项顺序），把系统性偏差打散。加上这一步后，被放大的错误从 11 条降到 3 条。</p>
        <h2>踩坑三：5 倍请求触发限流</h2>
        <p>采样数从 1 变 5，请求量翻 5 倍，很快就撞上网关的 <code>429 Too Many Requests</code>。我加了指数退避（初始 200 毫秒、最多 4 次重试），但更重要的是加上分级：先跑 1 次，如果平均 logprob 高于 -0.25 就直接返回，只有低置信度那部分才展开 5 次采样。这样 200 条里只有 63 条走到 5 次，成本只涨 2.6 倍而不是 5 倍，准确率保住 89%。</p>
        <h2>结论</h2>
        <p>自洽性投票的本质是用推理时的额外算力换准确率，它和微调、换模型是两条完全不同的路。我的落地原则是：只在边界样本上用，中文场景注意 logprob 的长度归一，5 次 prompt 必须做差异化改写以避免偏差被放大，并配一个置信度分级来控制成本。它救不了 prompt 本身写错的情况——那属于另一个问题。但当你发现「同一题多跑几次答案不一样」时，别急着调 temperature 到 0，那只是在掩盖模型的犹豫；把犹豫采样出来、让它投票，才是更诚实的做法。</p>
      `
    },
    {
      slug: "reasoning-model-tradeoff",
      category: "技术分享",
      tags: ["AI", "推理模型", "学习笔记"],
      date: "2026-11-30",
      title: "给 NPI 工艺冲突判断换上推理模型：准确率 71% → 88%，但延迟从 1.2 秒涨到 8.4 秒",
      excerpt: "推理模型不是万能升级。同样的工艺卡冲突判断题，普通模型 1.2 秒给出 71%，推理模型想 8.4 秒给到 88%——但把它用在发票字段抽取上，准确率反而掉了 6 个点。",
      reading: 10,
      content: `
        <p>看到推理模型在数学题上的表现，我第一反应是把它整个换进 NPI 工艺问答链路，以为准确率会白捡一截。结果一周跑下来，结论比我预想的复杂得多：在「两份工艺卡的淬火温度对不上，该信哪份」这类需要多步权衡的题上，它确实把准确率从 71% 拉到 88%；但换到「从 PDF 发票里抽 8 个字段」这种纯抽取任务，准确率反而从 96% 掉到 90%，延迟还翻了 7 倍。这篇记下我做的那组对照实验、踩过的三个坑，以及最后落地的分流式路由。</p>
        <h2>先分清楚哪些题值得「想」</h2>
        <p>我没有凭感觉换模型，而是把手头的任务分成两类跑对照。第一类是判断/推理题：工艺卡冲突取舍、硬度换算的边界判定、日报内容是否达标。第二类是确定性抽取题：发票字段抽取、文件自动归类、embedding 前的文本清洗。每类各 200 条标注样本，temperature 设 0，普通模型和推理模型各跑一遍，其余参数不动。结论很清楚：推理题上推理模型平均 +17 个点；抽取题上它 -6 个点，且 p95 延迟从 1.2 秒涨到 8.4 秒。原因不难懂——抽取题的答案已经在文本表面，多想的那些 token 只是在给幻觉制造机会。</p>
        <h2>三个坑：预算、超时、成本</h2>
        <p>第一个坑是思考预算被截断。推理模型有个 <code>max_tokens</code> 之外的「推理预算」参数，我一开始按普通模型的经验设成 1024，结果复杂题的推理链没走完就被打断，返回的 <code>finish_reason</code> 是 <code>length</code>，答案直接缺失。提到 4096 后才稳定，但代价是 token 消耗涨了 6 倍。第二个坑是网关超时：我的 HTTP 客户端超时设的 10 秒，推理模型 p99 能到 11 秒，批量跑时频繁触发 <code>ReadTimeout</code>，被上层当成失败重试，等于把同一道题烧了两遍钱。第三个坑是成本：单条推理 8.4 秒、token 是普通模型的 6 倍，如果全量切换，月账单会从 310 元冲到 1900 元。</p>
        <h2>落地：按任务类型分流，而不是全量替换</h2>
        <p>最后的方案是加一层分流：先用规则和一个小模型判断任务类型，抽取类走普通模型，判断类才走推理模型，并且只对置信度低于阈值的题升级。下面是我实际用的路由骨架：</p>
        <pre><code>def route_model(task: str, query: str, baseline_conf: float):
    """抽取类直接走快模型；判断类低置信度才升级到推理模型。"""
    EXTRACT_TASKS = {"invoice_fields", "classify", "clean_text"}
    if task in EXTRACT_TASKS or baseline_conf &gt;= 0.85:
        return call_llm(model="gpt-4o-mini", temperature=0, max_tokens=512)
    return call_llm(
        model="reasoning-model",
        reasoning_budget=4096,
        timeout=30,          # 网关超时必须大于推理 p99
        max_tokens=1024,
    )</code></pre>
        <p>分流后整体准确率回到 86%，接近全量推理的 88%，但月账单压到 520 元，p95 延迟 2.1 秒。这个折中比「全量升级」实用得多。</p>
        <h2>结论</h2>
        <p>推理模型是一次昂贵的升级，不是免费的准确率。它值不值，取决于题目是否真的需要多步推理：需要权衡的判断题能吃到 +17 个点，答案就在文本表面的抽取题反而不升反降。我的落地原则是三条：按任务类型分流、只对低置信度样本升级、把超时和预算按推理模型的真实分位数重设。别把推理模型当默认选项——先拿 200 条标注样本跑一遍对照，再决定它该出现在链路的哪一段。</p>
      `
    },
    {
      slug: "abstention-gate-hallucination",
      category: "技术分享",
      tags: ["AI", "幻觉抑制", "学习笔记"],
      date: "2026-11-30",
      title: "检索不到时它编了一个淬火温度：给 NPI 问答加拒答门控，幻觉 18% → 2%",
      excerpt: "让模型「不确定就说不知道」根本没用，它照样编得一本正经。真正起作用的是在答案生成前加一道基于检索相似度 + logprob 的门槛：该拒的拒掉，同时别把 9% 本来能答的题也误杀。",
      reading: 9,
      content: `
        <p>给 NPI 工艺问答做引用溯源之后，我最担心的事还是发生了：测试同事问了一句「X374X 制动盘的回火保温时间」，向量库里根本没有这条记录，模型却给出「保温 90 分钟」这样精确的答案，还配了个看起来很像引用的来源编号。这种幻觉比答不出来危险得多——现场工程师可能真按这个数字去排产。这篇记下我怎么加了一道拒答门控，把幻觉率从 18% 压到 2%，以及中间那个「拒答过头」的坑。</p>
        <h2>第一版：靠 Prompt 要求「不确定就说不知道」</h2>
        <p>最直觉的做法是在系统提示里加一句「如果资料不足请回答不知道」。我跑了 200 条测试，其中 60 条是知识库里确实没有答案的问题。结果模型只有 11 条老老实实说了不知道，剩下 49 条照样编。原因很简单：生成式模型天然倾向于给出流畅的答案，一句提示词压不住这种倾向，尤其在检索结果里有一堆「看起来相关其实无关」的片段时，它会挑一个最像的开始编。</p>
        <h2>第二版：检索相似度门槛，但误杀严重</h2>
        <p>我改成在生成前判断：取检索结果里最高余弦相似度 <code>s_max</code>，低于阈值直接拒答。阈值定 0.75 时，幻觉率降到 5%，但「过度拒答」飙升到 21%——很多 paraphrase 得比较远、其实答案就在库里的问题被误杀。我把阈值降到 0.65，过度拒答回落到 12%，幻觉又反弹到 11%。单靠一个相似度分数，两个指标像跷跷板，压不下去。</p>
        <h2>第三版：相似度 + logprob 双门槛</h2>
        <p>转机来自一个观察：模型编答案时，它对生成内容的 logprob 明显偏低——虽然措辞很确定，但底层概率分布很平。于是我把两个信号结合：先算检索最大相似度，再让模型对「能否回答」做一次带 logprob 的二分类判断，用 <code>logprobs</code> 拿到 yes token 的概率作为置信度。两个信号都过了才放行生成。核心逻辑如下：</p>
        <pre><code>import math

def should_answer(s_max, yes_logprob, s_th=0.62, conf_th=0.55):
    """双门槛：检索相似度和模型自报置信度必须同时过线。"""
    confidence = math.exp(yes_logprob)  # logprob → 概率
    return s_max &gt;= s_th and confidence &gt;= conf_th

# 判定提示词只要一个 yes/no，便于取 logprob：
# "仅依据给定片段，能否回答该问题？只输出 yes 或 no"
resp = client.chat.completions.create(
    model="gpt-4o-mini",
    logprobs=True, top_logprobs=5, temperature=0,
    messages=[{"role": "user", "content": gate_prompt}],
)
yes_lp = next(t.logprob for t in resp.choices[0].logprobs.content[0].top_logprobs
              if t.token.strip().lower() == "yes")</code></pre>
        <p>调参后定在 <code>s_th=0.62</code>、<code>conf_th=0.55</code>：幻觉率降到 2%，过度拒答控制在 9%。那 9% 我转成「转人工 + 展示检索到的最相近片段」，既没编造，也没把用户直接挡在门外。</p>
        <h2>踩过的坑</h2>
        <p>一个坑是 yes/no 的 token 形态不固定，有时带空格、有时是「Yes」，我用 <code>t.token.strip().lower()</code> 才取到。另一个坑是 logprob 需要开 <code>logprobs=True</code> 且 <code>top_logprobs</code> 至少设 5，否则 yes 不在返回列表里会抛 <code>StopIteration</code>。还有一个反直觉的点：置信度校准要在自己的数据上做——公开经验值 0.55 在我的样本上最优，是因为我的检索库质量中等，换到干净语料上得重新画校准曲线。</p>
        <h2>结论</h2>
        <p>「不确定就说不知道」是一句愿望，不是一道防线。真正能抑制幻觉的是可量化的门槛：检索相似度告诉你「有没有料」，logprob 告诉你「模型自己信不信」，两者同时过线才放行。这套门控的代价是 9% 的过度拒答，我用转人工兜住了。最大的教训是——幻觉抑制不能只靠 Prompt，得把它做成一个有信号、有阈值、能在自己数据上校准的工程环节。</p>
      `
    },
    {
      slug: "lost-in-the-middle-context",
      category: "技术分享",
      tags: ["AI", "长上下文", "学习笔记"],
      date: "2026-11-30",
      title: "把 12 份工艺卡塞进上下文后，模型只答首尾两份：中间遗忘害我返工一整晚",
      excerpt: "检索全对、rerank 也对了，答案就躺在上下文第 6 份文档里，模型却视而不见。把关键块搬到首尾，准确率从 0.62 回到 0.89——问题不在检索，在模型读长文本的位置偏好。",
      reading: 9,
      content: `
        <p>给 NPI 工艺文件系统做批量工艺问答时，我遇到一个诡异的问题：检索明明召回了对的工艺卡，rerank 也把它排进了前 3，可模型就是答不出「X374X 制动盘的淬火温度」。我把日志翻出来，那段答案白纸黑字躺在第 6 份工艺卡里，上下文窗口够用，没有任何截断。最后发现问题不在检索，也不在 Prompt，而在模型读长文本时的位置偏好——这叫 Lost in the Middle（中间遗忘）。这篇记下我做的那组位置实验、踩过的三个坑，以及最后把准确率从 0.62 拉回 0.89 的重排方案。</p>
        <h2>先复现：把同一段答案挪到不同位置</h2>
        <p>为了确认不是检索的锅，我固定了 12 份工艺卡、每份约 800 token，总共 9600 token，把唯一包含答案的那份分别放到第 1、4、6、9、12 位，其余 11 份都是无关的相似文档。temperature 设 0，每档跑 100 道题。结果很直白：答案在第 1 位准确率 0.91，第 12 位 0.88，第 4 位 0.74，第 6 位 0.62，第 9 位 0.68。同一份材料、同一个问题、同一套参数，只是换了个位置，准确率差了 29 个百分点。模型对开头和结尾记得牢，中间那段几乎被当成背景噪声。</p>
        <h2>踩过的坑：我一开始全往错误方向使劲</h2>
        <p>第一反应是召回坏了，我把向量库、rerank 模型全查了一遍，指标都正常。第二反应是 Prompt 不够狠，我在系统提示里加了一句「请特别注意第 6 份工艺卡」，结果准确率反而掉到 0.58——模型开始过度关注所有带编号的内容，把无关卡片里的数字也抄了进来。第三个坑更隐蔽：我以为把上下文压短就好，于是砍掉了 6 份文档，剩 6 份时准确率确实回到 0.85，但代价是另外 6 份里可能被问到的工艺参数全部丢失。靠删文档换准确率，等于把问题转嫁给下一次提问。</p>
        <h2>我的解法：检索后重排，把最相关的放首尾</h2>
        <p>既然模型天然偏爱首尾，那就顺着它的偏好来。检索和 rerank 照常做，拿到排序后的块列表，不再按分数从高到低依次铺进上下文，而是把最高分放开头、次高分放结尾、中间的按分数从两端向中间交错填充。同时在每个块前加稳定的序号和来源标记，方便模型定位。</p>
        <pre><code>def interleave_reorder(chunks, top_k=12):
    """rerank 后的 chunks 已按相关度降序；把高相关块铺到首尾两端。"""
    picked = chunks[:top_k]
    left, right = [], []
    for i, c in enumerate(picked):
        (left if i % 2 == 0 else right).append(c)
    # 左半正序、右半倒序 → 最高分在开头，次高分在结尾
    ordered = left + right[::-1]
    return [
        "[文档 {}/{}] 来源:{} ".format(idx + 1, len(ordered), c["source"]) + c["text"]
        for idx, c in enumerate(ordered)
    ]</code></pre>
        <p>重排后同一批 100 道题重跑，中间位置的准确率从 0.62 回到 0.89，整体 P95 从 0.71 升到 0.90。另外两个辅助手段也有效：一是把 12 份文档压成「首尾放全文、中间只放摘要句」的混合结构，token 从 9600 降到 6100；二是在问题末尾明确要求「只引用给定文档中出现的数值」，把幻觉编造从 7 例压到 1 例。</p>
        <h2>结论</h2>
        <p>Lost in the Middle 不是检索的失败，而是模型注意力的结构性偏好。我以前的排查顺序是「检索 → Prompt → 模型」，这次证明应该先做一次位置实验：把同一份答案在上下文里挪几个位置跑一遍，成本几分钟，能直接定位问题在不在检索。真正的修复不是堆更多 token，而是承认模型读长文本有偏好，主动把关键信息放到它看得见的首尾。顺带记一笔：靠删文档换准确率是最差的方案，它把风险藏到了下一次提问里。</p>
      `
    },
    {
      slug: "matryoshka-dim-truncation",
      category: "技术分享",
      tags: ["AI", "向量检索", "学习笔记"],
      date: "2026-11-30",
      title: "把 Embedding 从 1024 维砍到 256 维：file-manager 索引体积降 73%，代价是召回掉了 3 个点",
      excerpt: "以为维度越高越好，直到 40 万块的向量库把内存吃满。换成支持 Matryoshka 的模型截断到 256 维，存储直接降七成——但截断后忘了重新归一化，召回率一夜从 0.94 掉到 0.71。",
      reading: 10,
      content: `
        <p>file-manager 的向量库涨到 40 万个块之后，我开始遇到内存告警：1024 维 float32 向量，单份 4KB，40 万份就是 1.6GB，加上索引结构常驻内存直接逼近机器的可用上限。我一度以为必须换机器或者降库容量，直到翻到 Matryoshka 表征学习（MRL）这篇工作——同一个模型输出的向量，只取前 256 维依然带着足够区分度，存储和计算能直接砍掉四分之三。这篇记下我把索引从 1024 维砍到 256 维的全过程，以及那个让我召回率一夜从 0.94 掉到 0.71 的低级失误。</p>
        <h2>先算清账：维度到底占了多少</h2>
        <p>我用的 embedding 模型原生输出 1024 维，支持 Matryoshka 训练，意味着前面的维度是「主成分」，截断后仍然可用。40 万块按维度算：1024 维 × 4 字节 = 4096 字节/块，合计约 1.64GB；512 维降到 820MB；256 维降到 410MB；128 维只要 205MB。省下的不只是内存，还有相似度计算的算力——检索时比较的浮点对数量随维度线性下降。看起来截得越狠越赚，但召回率要实测。</p>
        <h2>翻车：截断之后忘了重新归一化</h2>
        <p>第一版我直接在写入前切片：<code>vec[:256]</code>，索引重建后跑评测，Recall@10 从 0.94 崩到 0.71。我查了半天以为是维度信息损失太大，差点放弃方案。真正的 bug 是：原向量是 L2 归一化过的（模长 1），截断到 256 维后模长不再是 1，余弦相似度如果不重新归一化，实际算出来的是缩放过的点积，长向量被系统性高估，排序全乱了。修法只有一步——截断后重新归一化。</p>
        <pre><code>import numpy as np

def truncate_and_normalize(vec, dim=256):
    """Matryoshka 截断：取前 dim 维后必须重新 L2 归一化。"""
    v = np.asarray(vec[:dim], dtype=np.float32)
    norm = np.linalg.norm(v)
    if norm == 0:
        return v
    return v / norm

# 写入向量库和查询向量必须用同一个函数
doc_vec = truncate_and_normalize(model.encode(text), 256)
query_vec = truncate_and_normalize(model.encode(query), 256)</code></pre>
        <h2>维度扫描与报错处理</h2>
        <p>修好归一化后我做了完整的维度扫描：128 维 Recall@10=0.88、索引 205MB；256 维 0.91、410MB；512 维 0.93、820MB；1024 维 0.94、1.64GB。256 维是性价比拐点——只掉 3 个点，存储和算力省四分之三。另外踩到一个维度不匹配的坑：写入用 256 维、查询忘了改，Chroma 直接抛 <code>InvalidDimensionException: Collection expects 256 dims but got 1024</code>；换成 pgvector 则是 <code>vector dimension mismatch</code>。这类报错很友好，一眼能定位，但一定要在代码里把维度写成同一个常量，别两处硬编码。</p>
        <h2>结论</h2>
        <p>Matryoshka 截断是「用一点召回换一大截资源」的实用杠杆，尤其适合内存吃紧的自托管向量库。这次最大的教训不是技术本身，而是我差点把一个归一化 bug 误判成「维度信息不够」——如果当时直接下结论说截断不可用，就会错失一个省 1.2GB 的方案。排查顺序应该是先验证向量模长和相似度定义，再谈信息损失。凡是对向量做了切片、加法、量化这类操作，第一件事就是重新归一化并复跑评测。</p>
      `
    },
    {
      slug: "rag-metadata-permission-filter",
      category: "技术分享",
      tags: ["AI", "元数据过滤", "学习笔记"],
      date: "2026-11-30",
      title: "给 NPI 工艺卡检索加权限过滤：搜到了别的项目，越权 7 次后我把 post-filter 换成 pre-filter",
      excerpt: "向量检索只认语义不认权限。员工用「生产模修」账号搜一句「X374X 淬火温度」，拿回来的却是另一个项目组才有权看的工艺卡；第一版在结果里过滤，Recall@5 直接从 0.85 掉到 0.31。",
      reading: 10,
      content: `
        <p>给 NPI 工程文件系统的工艺卡检索做完分块、rerank、查询改写之后，Recall@5 稳定在 0.85，我以为这条线可以收工了。直到测试同事用「生产模修」账号搜了一句「X374X 制动盘淬火温度」，返回的却是另一个项目组才有权看的工艺卡。向量检索只认语义相似度，完全不认权限——这不是 bug，是我从一开始就漏掉的一层。这篇记下我把权限过滤塞进 RAG 的全过程，以及为什么「检索完再筛」这个看起来最省事的办法会把召回率打到 0.31。</p>
        <h2>事故复盘：语义命中，权限越界</h2>
        <p>我把那次测试的日志翻出来，同一类问题一共 7 次：员工能看到不该看的项目工艺参数。根因很清楚——入库时每个块只存了 <code>text</code> 和 <code>source</code>，没有存 <code>project_id</code>、<code>stage</code>、<code>allowed_roles</code> 这些元数据。系统里本来有一套完整的权限体系：项目级可见范围、阶段级子文件夹、职位角色（项目管理员 / PD / PQE / 生产模修），但那套体系只管住了文件下载，没管住 RAG。更要命的是我最初的处理方式：前端根据角色把越权的块隐藏掉。可答案已经进了 LLM 上下文，工艺参数已经生成完了，前端隐藏只是把危险结果藏起来，没有任何意义。</p>
        <h2>第一版：post-filter，Top-K 被稀释</h2>
        <p>最直觉的改法是「先按语义取 Top-20，再按权限筛掉没权的，剩下 5 个塞给 LLM」。我写了这么一版：</p>
        <pre><code>def retrieve_post_filter(query, user, top_k=20):
    hits = collection.query(query_texts=[query], n_results=top_k)
    allowed = [
        h for h, meta in zip(hits["documents"][0], hits["metadatas"][0])
        if user.project_id in meta["project_ids"]
        and user.role in meta["allowed_roles"]
    ]
    return allowed[:5]</code></pre>
        <p>跑评测集，Recall@5 从 0.85 掉到 0.31。把失败题打开看就明白了：Top-20 里通常只有 3 到 5 个块属于当前用户的项目，筛完剩 3 个，其中还有 2 个只是语义相近的无关段落。<strong>post-filter 的致命问题是它在候选集之外做筛选——真正有权看且相关的块可能排在第 25 位，Top-20 阶段就已经被丢掉了。</strong>筛得越严，塞给 LLM 的上下文越差。</p>
        <h2>第二版：pre-filter，把权限写进查询</h2>
        <p>正确的顺序是把权限条件在向量检索之前就交给索引，让索引只在有权看的文档里做相似度排序。我用的是 Chroma 的 <code>where</code> 条件：</p>
        <pre><code>def retrieve_pre_filter(query, user, top_k=5):
    where = {
        "$and": [
            {"project_ids": {"$contains": user.project_id}},
            {"allowed_roles": {"$contains": user.role}}
        ]
    }
    hits = collection.query(
        query_texts=[query],
        n_results=top_k,
        where=where
    )
    return hits["documents"][0]</code></pre>
        <p>同一套评测集重跑，Recall@5 回到 0.83，相比不过滤的 0.85 只掉了 2 个点，越权次数 7 → 0。<strong>这 2 个点是必须付的代价：过滤缩小了候选空间，但换来的是结果从根上就不会越权。</strong>而且 pre-filter 把安全边界放在了检索层，就算以后换了 LLM、换了 prompt，权限也不会失效。</p>
        <h2>元数据建模：三个字段够用</h2>
        <p>过滤逻辑能不能跑对，取决于入库时的元数据。我把每个块需要携带的字段压到最少三个：<code>project_ids</code>（数组，一个块可能属于多个项目）、<code>stage</code>（阶段，用于子文件夹级联）、<code>allowed_roles</code>（展开成布尔键）。入库函数：</p>
        <pre><code>def build_metadata(doc):
    meta = {
        "project_ids": [doc.project_id.upper()],
        "stage": doc.stage,
        "source": doc.file_name
    }
    for role in set(doc.allowed_roles) | {"admin"}:
        meta["role_" + role] = True
    return meta</code></pre>
        <p>过滤时角色条件写成 <code>{"role_" + user.role: True}</code>，配合项目条件做 <code>$and</code>。这里有个我踩了两小时的坑，单独放在下一节讲。</p>
        <h2>踩过的坑：list 元数据与 contains 的组合</h2>
        <p>第一版我把 <code>allowed_roles</code> 存成 JSON 字符串 <code>"['PD', 'engineer']"</code>，然后用 <code>$contains: "PD"</code> 过滤，结果一条都匹配不上——字符串包含判断是整体匹配，不是数组元素匹配。改成真正的 list 之后，Chroma 又报 <code>InvalidArgumentException: Expected where value to be str, int, float or bool</code>，因为它这一版的 <code>$contains</code> 只支持标量。最后的解法是把角色展开成一组布尔键：<code>role_PD: true</code>、<code>role_engineer: true</code>。另外两个小坑：一是项目 ID 大小写混用（<code>X374X</code> 与 <code>x374x</code>）导致过滤空集，统一 <code>upper()</code> 后解决；二是表格块从父文档继承元数据时漏了 <code>project_ids</code>，检索时静默返回 0 条，我加了入库后抽样校验才揪出来。</p>
        <h2>结论</h2>
        <p>权限这类硬约束，绝不能放在 LLM 之后处理——答案一旦生成，藏起来也来不及了。pre-filter 相比 post-filter 的代价只是召回降 2 个点，收益却是越权归零和一条稳定的安全边界。<strong>RAG 里的「能不能看」属于检索条件，不是展示条件；把它写进 where 子句，比写在前端 if 里可靠得多。</strong></p>
      `
    },
    {
      slug: "batch-api-offline-inference",
      category: "技术分享",
      tags: ["AI", "Batch API", "学习笔记"],
      date: "2026-11-30",
      title: "把工作日报的周报生成搬进 Batch API：账单 312 → 165 元，代价是等 12 小时",
      excerpt: "实时接口又快又贵，批量接口半价但要等。当周报是「周五晚上跑、周一早上看」的任务时，这笔账很好算——但第一次提交就吃了 400，还差点因为 24 小时窗口错过晨会。",
      reading: 9,
      content: `
        <p>工作日报系统每周五要给 60 多名员工各生成一份周报。之前走实时 Chat Completions 接口：并发拉到 8 路，周五晚上跑 40 分钟，撞上限流就整批重试，上个月账单 312 元。把这批「没人催着要、晚上跑完第二天看」的任务搬进 Batch API 之后，账单降到 165 元，但第一次提交直接吃了 400，还差点因为 24 小时的完成窗口错过周一晨会。这篇记下迁移全过程，以及三个只有离线推理才会踩到的坑。</p>
        <h2>为什么这批任务适合批量</h2>
        <p>判断标准其实就两条：<strong>用户是否在等即时结果</strong>、<strong>任务是否能一次性攒够量</strong>。周报两条都满足——没人会在周五晚上 8 点盯着屏幕等自己的周报，而 60 份报告正好可以打成一个批次。Batch API 的价格是实时接口的一半，限流也更宽松。反过来说，我在 file-manager 里做的「上传文件后即时摘要」就绝对不能搬过去，用户就站在那里等。</p>
        <h2>第一版 JSONL：400 报错与 request_id 映射</h2>
        <p>Batch API 不吃普通请求，要上传一个 JSONL 文件，每行一个独立的请求。我第一次直接把请求体塞进去，接口回了 <code>400 Invalid request: 'custom_id' field is required</code>。补齐 <code>custom_id</code> 后能跑通了，这个字段是用来把结果映射回数据库的，我直接用「用户 ID + 周次」拼：</p>
        <pre><code>import json
from openai import OpenAI

client = OpenAI()

def build_jsonl(reports, model="gpt-4o-mini"):
    lines = []
    for r in reports:
        lines.append(json.dumps({
            "custom_id": "weekly_" + r["user_id"] + "_" + r["week"],
            "method": "POST",
            "url": "/v1/chat/completions",
            "body": {
                "model": model,
                "messages": [
                    {"role": "system", "content": WEEKLY_PROMPT},
                    {"role": "user", "content": r["raw"]}
                ],
                "temperature": 0.3,
                "response_format": {"type": "json_object"}
            }
        }, ensure_ascii=False))
    return "\\n".join(lines) + "\\n"</code></pre>
        <p>提交之后拿到 <code>batch.id</code>，把这个 ID 写进 SQLite，前端就能显示「周报生成中」：</p>
        <pre><code>batch = client.batches.create(
    input_file_id=uploaded.id,
    endpoint="/v1/chat/completions",
    completion_window="24h"
)
db.execute("UPDATE weekly SET batch_id=? WHERE week=?",
           (batch.id, week))</code></pre>
        <h2>部分失败：批次 completed 不等于全部成功</h2>
        <p>第二个坑是语义上的。批次状态变成 <code>completed</code> 之后，我以为是 60 份全部成功，结果解析输出文件时发现 <code>error</code> 文件里有 2 条——某两个员工的原始日报里含超长表格，触发了 <code>context_length_exceeded</code>。批次级状态和单条级状态是两回事，解析时必须逐条判断：</p>
        <pre><code>for line in result_text.splitlines():
    item = json.loads(line)
    if item["response"]["status_code"] != 200:
        failed.append((item["custom_id"], item["response"]["body"]))
        continue
    content = item["response"]["body"]["choices"][0]["message"]["content"]
    save_report(item["custom_id"], json.loads(content))</code></pre>
        <p>我把这 2 条失败的报告降级重写（截断表格、只保留汇总行）后单独重提，才凑齐 60 份。<strong>「批次完成」只代表服务端处理完了，不代表每条都成功，这个区别必须在代码里显式处理。</strong></p>
        <h2>24 小时窗口带来的产品改动</h2>
        <p>第三个坑是产品层面的。Batch API 给的是最长 24 小时的完成窗口，实际那批 60 份用了约 12 小时。这逼着我给周报加了一个状态机：<code>queued → running → completed / failed</code>，完成前前端显示进度而不是空白，完成后发邮件通知。以前是「点了就等 40 秒」，现在是「周五提交、周一收货」，用户预期完全不一样，我在提交按钮旁边加了一句「通常次日早晨完成」才没有同事来问「是不是卡住了」。</p>
        <h2>踩过的坑</h2>
        <p>除了上面三个，还有两个小的：一是 <code>custom_id</code> 长度有限制，我一开始把整个标题拼进去，报 <code>Invalid 'custom_id': must be 64 characters or less</code>，改成「用户 ID + 周次」后只有 20 来个字符；二是时区，<code>completion_window="24h"</code> 是从提交时刻算起，不是自然日，我按自然日写轮询任务时白等了一轮。</p>
        <h2>结论</h2>
        <p>Batch API 的账很好算：能攒够量、不要求即时返回的推理任务，成本直接砍半，限流压力也小。但它换走的是「即时性」，你得多做状态机、通知、逐条错误处理这三件事。<strong>我的判断标准是：用户愿意等多久，就决定这批任务该走实时还是批量——技术选型之前，先看清需求里那个隐含的 SLA。</strong></p>
      `
    },
    {
      slug: "rag-chunking-strategy",
      category: "技术分享",
      tags: ["AI", "RAG", "学习笔记"],
      date: "2026-11-28",
      title: "给 file-manager 重做 RAG 分块：一张 14 行工艺表被腰斩，改父子块后完整答案命中率 61% → 88%",
      excerpt: "换了更强 embedding、加了 rerank、做了查询改写，Recall@5 涨到 0.85，「答案缺一半」的投诉却没停。把 Top-20 块打出来才发现：七成失败是切片切错了，模型再强也变不出块里没有的信息。",
      reading: 9,
      content: `
        <p>file-manager 的智能检索上线三个月，我先后换过更强的 embedding、加过 rerank、做过查询改写，60 题评测集的 Recall@5 从 0.68 一路提到 0.85。可同事的反馈始终是那句：「文件能搜到，但答案总缺一半。」我一度以为模型还不够聪明，直到把失败的 23 道题逐条打开，才发现根子不在检索模型，而在我一个月前随手定下的切片参数——固定 512 token 窗口，把一张 14 行的工艺参数表从中间劈成了两半。这篇记下我重做分块策略的全过程，以及一个反直觉的结论：换模型解决不了「切错了」的问题。</p>
        <h2>症状：检索命中了，答案却缺一半</h2>
        <p>先看现象。评测集里有一道题：「X374X 制动盘的淬火温度和回火时间分别是多少？」检索 Top-5 里确实有那份工艺卡，rerank 后它还排在第一位，可 LLM 生成的答案里只有淬火温度，回火时间那一栏是空的。我一开始怀疑是 rerank 把正确的块挤掉了，把 Top-20 全打出来看，前 20 个块里没有任何一个同时包含这两列。<strong>这说明问题出在入库阶段——检索是在块（chunk）层面做的，块里没有的信息，模型再强也变不出来。</strong></p>
        <h2>根因：512 token 固定窗口把表格腰斩</h2>
        <p>我去翻了索引脚本，切片逻辑是当年写 demo 时图省事留下的：按 512 token 硬切，overlap 50。那张工艺参数表在 Markdown 里是 14 行，前 7 行落在第 3 个块，后 7 行落在第 4 个块，中间只 overlap 了两行表头。检索「回火时间」时命中第 4 块，但那一块丢了「X374X 制动盘」这个主语，rerank 打分自然不高；命中第 3 块时又完全没有回火列。我把这类失败归了类：23 道失败题里，14 道是表格/清单被切断，5 道是完整段落被切成两半导致指代（「它」「该工序」）悬空，剩下 4 道才是真正的检索问题。<strong>七成失败是切片造成的。</strong></p>
        <h2>第一版修复：按标题边界切，表格整体不拆</h2>
        <p>第一版我改了两件事：不再按 token 数硬切，而是优先在 Markdown 标题（## / ###）处断块；检测到表格则整块保留，宁可超长也不拆。切块函数核心是这样的：</p>
        <pre><code>import re
MAX_TOKENS = 512

def split_document(md_text):
    """按标题边界切块，表格整体保留不拆"""
    lines = md_text.splitlines()
    blocks, cur = [], []
    for line in lines:
        is_table = line.strip().startswith("|")
        is_heading = bool(re.match(r"^#{2,3}\\s", line))
        if is_heading and cur and not is_table:
            blocks.append("\\n".join(cur))
            cur = []
        cur.append(line)
    if cur:
        blocks.append("\\n".join(cur))

    out = []
    for b in blocks:
        # 表格不拆；超长块才按字数二次切（中文约 2 字符/token）
        if len(b) &lt;= MAX_TOKENS * 2 or "|" in b:
            out.append(b)
        else:
            out.extend(_hard_split(b, MAX_TOKENS * 2))
    return out</code></pre>
        <p>注意正则里的 <code>\\s</code> 和拼接里的 <code>\\n</code> 在写入配置时都要双写转义，否则模板字符串会把它们吃掉——这是我第一次跑的时候切块全挤成一行的原因。</p>
        <h2>第二版：父子块 small-to-big，小块检索、大块喂给 LLM</h2>
        <p>按标题切完，完整答案命中率从 61% 提到 76%，但没到我想停的程度——有的章节本身就长，整块塞进去后 LLM 被无关细节干扰。第二版我用了 small-to-big：用 256 token 的子块做检索（定位准），返回时把子块所属的 1024 token 父块整个喂给 LLM（上下文全）。子块继承父块的标题路径作为元数据，rerank 时用得上，跨文档检索时也能靠「X374X 制动盘 / 热处理工艺」这种路径把同类表格区分开。</p>
        <h2>三轮数字：完整答案命中率 61% → 76% → 88%</h2>
        <p>用同一套 60 题评测集复测，结论很干净：基线（512 硬切）61%；第一版（标题边界 + 表格不拆）76%；第二版（父子块 small-to-big）88%。Recall@5 同步从 0.85 涨到 0.93，p95 延迟从 620ms 到 710ms——多出的 90ms 是父块拼接和 rerank 的代价，换来 27 个百分点的完整答案率，这笔账划算。</p>
        <h2>踩过的坑</h2>
        <p>坑有三个。一是 overlap 别贪多：我试过把 overlap 从 50 加到 200，结果相邻块高度重复，Top-5 里塞进三个内容几乎一样的块，实际信息量反而下降，Recall@5 掉了 3 个点。二是父子块的 token 成本：父块 1024 token 喂给 LLM，单次问答输入从 2100 涨到 3400 token，一个月多花约 180 元，我给高频问题加了语义缓存才压回来。三是元数据继承：子块如果不带父块标题路径，「回火时间」会命中十几个不同零件的同类表格，rerank 根本分不清，必须把路径写进子块元数据。</p>
        <h2>结论</h2>
        <p>分块是 RAG 里最不起眼、也最容易被低估的一环。它决定了检索粒度的上限：<strong>模型再强，也只能从你切好的块里找答案。</strong> 我的经验是——有表格和清单的工程文档，别用固定 token 硬切；先用语义边界（标题、段落）切，表格整体保留；再上 small-to-big 兼顾定位精度和上下文完整。下次遇到「搜得到但答不全」，先别急着换 embedding，把 Top-20 块打出来看看，八成是切片出了问题。</p>
      `
    },
    {
      slug: "zero-shot-classification",
      category: "技术分享",
      tags: ["AI", "文本分类", "实践"],
      date: "2026-11-28",
      title: "给 NPI 上 AI 文件自动归类：零样本只有 71%，卡在「生产模修」和「工艺更改」的边界上",
      excerpt: "以为零样本分类「给个类别名就能用」，480 份工艺文件跑出 71%，错例 112 份集中在两个边界模糊的类。补上业务定义和每类 3 个样例后到 89%，剩下的 11% 连老师傅都分不清。",
      reading: 8,
      content: `
        <p>NPI 工程文件管理系统里，同事上传工艺文件时要在下拉框手选「阶段」和「子文件夹」，X374X 项目光阶段就有 7 个、子文件夹 20 多个，选错归档就串了。我想用 LLM 做自动归类，第一版只把类别名丢给模型，在 480 份历史文件上跑出 71% 准确率——错的那 139 份里，有 112 份集中在「生产模修」和「工艺更改」这两个类别的边界上。这篇记下我怎么把准确率从 71% 提到 89%，以及剩下 11% 为什么连老师傅都分不清。</p>
        <h2>第一版：只给类别名，准确率 71%</h2>
        <p>第一版 Prompt 简单粗暴：把 7 个类别名拼成列表，让模型「选出最匹配的一个」，temperature 设 0。480 份文件跑下来，准确率 71%。我把错例导成 CSV 逐条看，发现两个规律：一是模型对「生产模修」和「工艺更改」明显偏向某一个（后来发现「生产模修」在列表里排第 3，存在位置偏置）；二是很多文件标题本身信息量就不够，比如「更改通知单 03」，光看标题谁也不知道归哪一类。</p>
        <h2>错在哪：类别边界模糊，置信度还虚高</h2>
        <p>我找资深 PQE 同事聊，才明白这两个类别在业务上本来就有灰度：设备参数调整算「生产模修」，改了工艺参数表算「工艺更改」，但「换刀具后调整进给量」到底算哪个，问三个工程师能给出两个答案。<strong>模型学不会的边界，本质是业务定义本身没写清楚。</strong> 更麻烦的是置信度：我让模型顺带输出 0-1 的分数，结果 90% 的预测都给了 0.85 以上，这个数字根本没法用来做「低置信度转人工」的路由——自报分数在这里是不可信的。</p>
        <h2>第二版：类别定义 + 每类 3 个样例 + 证据句</h2>
        <p>第二版做了三件事：给每个类别写一句业务定义（尤其那两个边界类，写清「设备参数」和「工艺参数表」的区别），每类配 3 个真实历史文件名作样例，并要求模型输出一句判据文字而不是光秃秃的标签。分类函数长这样：</p>
        <pre><code>CATEGORIES = {
    "生产模修": "设备/模具本身的维修与参数调整，例：换刀具后调进给",
    "工艺更改": "工艺文件、参数表、作业指导书的版本变更",
    # ... 其余 5 类
}

def classify(title, client):
    prompt = "你是 NPI 文件管理员。根据标题选一个类别：\\n"
    for name, desc in CATEGORIES.items():
        examples = ", ".join(EXAMPLES[name])
        prompt += f"- {name}：{desc} 例：{examples}\\n"
    prompt += f"\\n文件标题：{title}\\n"
    prompt += "只输出 JSON：{ category, evidence }，evidence 是一句话判据"
    out = client.chat(prompt, temperature=0,
                      response_format={"type": "json_object"})
    return json.loads(out)</code></pre>
        <p>这里的 <code>\\n</code> 同样要在配置里写成双反斜杠，否则 prompt 里的换行会变成字面字符。</p>
        <h2>置信度校准：用证据句代替自报分数</h2>
        <p>既然自报分数不可信，我改用证据句做路由：让模型解释「为什么归到这一类」，再用一条简单规则判断——证据句里出现类别定义里的关键词（如「参数表」「版本变更」）视为高置信；含「可能」「似乎」「不确定」这类词就转人工队列。480 份文件里 53 份进了人工队列，同事只需复核这 53 份，其余 427 份直接入库，整体准确率到 89%，人工工作量比全手动少了 89%。</p>
        <h2>踩过的坑</h2>
        <p>三个坑。第一，temperature 必须设 0：我忘了设，同一批文件跑两次结果差了 6 个百分点，分类这种确定性任务不该有任何随机性。第二，标签顺序偏置：排在前面的标签被选中概率明显更高，我把「生产模修」从第 3 位挪到第 6 位，它的占比从 34% 掉到 22%，最后改成每次随机打乱顺序 + 三次投票取多数才稳定。第三，长文件名截断：有些文件名带完整路径和日期，超过 200 字符后模型只看到后半截，我把路径剥掉、只留 basename 再送进去。</p>
        <h2>结论</h2>
        <p>零样本分类适合「类别少、边界清晰、有人工兜底」的场景：接入成本低，不用标注数据，一周就能上线。但它救不了模糊的业务定义——那 11% 的错例里大半是连人都分不清的，这种时候与其继续调 Prompt，不如把边界问题拉回业务侧定义清楚，或者干脆保留人工确认。<strong>LLM 分类的上限，是类别定义的清晰度，不是模型的参数量。</strong></p>
      `
    },
    {
      slug: "query-rewriting-hyde",
      category: "技术分享",
      tags: ["AI", "检索", "学习笔记"],
      date: "2026-11-27",
      title: "给 file-manager 检索加了查询改写：Recall@5 从 0.68 到 0.81，HyDE 却把结果拖回 0.71",
      excerpt: "大家都说「多改写几个查询就能召回到」，我照做后延迟翻了 2.4 倍、准确率反而掉。真正起作用的是 step-back 提问和 RRF 融合，HyDE 在我的工程文档场景里是负优化。",
      reading: 10,
      content: `
        <p>file-manager 的智能检索上线后，同事用得最多的搜索词是「那个改过三次的工艺文件」这种口语化说法。我的向量检索对「X374X 制动盘 工艺变更」这类规范词召回得不错，一碰到这种模糊指代就抓瞎。我用 60 题评测集（就是《我给 AI 检索建了套 60 题评测集》那篇里建的）量了一下，Recall@5 只有 0.68。于是决定加查询改写，把用户一句话扩成多个检索 query。一个月后 Recall@5 到了 0.81，但中间 HyDE 那版一度掉到 0.71、延迟从 380ms 涨到 910ms。这篇记下每一版的真实数字和原因。</p>
        <h2>基线：0.68 的 Recall@5 到底差在哪</h2>
        <p>我先没急着改代码，把 60 道题按失败类型分了类。20 道失败的题里，11 道是「用户用了业务口语，文档里是规范术语」（比如搜「锁机流程」，文档里写的是「设备联锁控制」），6 道是「一个问句里藏了两个意图」（「找一下上周的报价，还有对应的图纸」），剩下 3 道是文档本身就没写清楚。也就是说，<strong>大部分失败不是向量库不行，而是查询词和文档词不在一个语义平面上</strong>——这正是查询改写能解决的问题。</p>
        <h2>第一版：多查询改写，Recall@5 0.68 → 0.79，延迟 380 → 910ms</h2>
        <p>我让模型把原始 query 改写成 4 个不同角度的检索式：原词、同义扩展、术语规范化、场景补全。4 个 query 各召回 Top-20，用 RRF（Reciprocal Rank Fusion）融合成最终列表。加上一路 step-back，代码核心是这样的：</p>
        <pre><code>def rewrite_queries(q, client, n=4):
    prompt = "把检索词改写成 %d 个不同角度的查询，保持业务实体词原样：" % n
    out = client.chat(prompt + " 原词：" + q, temperature=0.3)
    return [s.strip() for s in out.splitlines() if s.strip()][:n]

def step_back(q, client):
    return client.chat("这类问题在文档分类里属于哪一类？只答类名：" + q)

def rrf_fuse(rankings, k=20):
    scores = {}
    for ranking in rankings:
        for rank, doc_id in enumerate(ranking):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank + 1)
    return sorted(scores, key=scores.get, reverse=True)

# 4 路改写 + 1 路 step-back，各取 Top-20 后 RRF 融合，Top-15 送 rerank
rankings = [search(s)[:20] for s in rewrite_queries(q, client) + [step_back(q, client)]]
final_ids = rrf_fuse(rankings)[:15]</code></pre>
        <p>Recall@5 从 0.68 涨到 0.79，收益是真的。但 p95 延迟从 380ms 涨到 910ms——一次搜索要等 4 路并发召回 + 1 次改写模型调用，瓶颈是改写模型那次约 400ms 的串行调用。后来我按 query 指纹把改写结果缓存起来（注意不是语义缓存，是完全一致的 key），重复问同一句话就跳过模型，p95 回落到 520ms。</p>
        <h2>HyDE：看起来很美，实测把我拖回 0.71</h2>
        <p>看过 HyDE（Hypothetical Document Embeddings）论文后我以为找到了银弹：让模型先「假想」一篇能回答问题的文档，再用假文档的 embedding 去检索，绕开查询词和文档词不对齐的问题。我照着实现，Recall@5 掉到 0.71。原因很具体：工艺文件里大量是参数表和编号（比如「HRC 38-42」「X374X-B-03」），模型生成的假文档是一段流畅的自然语言，里面编造的参数和真实文档对不上，embedding 反而被带偏。<strong>HyDE 适合答案能被自然语言复述的领域，不适合答案本身是精确编号和数值的工程文档</strong>。这是我这次最贵的一课：论文里的平均提升不代表你的数据分布。</p>
        <h2>真正起作用的是 step-back：退一步问「这类问题属于什么」</h2>
        <p>最后救场的是 step-back prompting：不改查询词本身，而是先抽象一层。「那个改过三次的工艺文件」step-back 成「工艺变更记录的版本管理」，再用这个抽象问题做一路额外召回，和多查询改写的结果一起 RRF 融合。这一步只多加一次模型调用，Recall@5 从 0.79 涨到 0.81，而且对那 11 道口语化失败题特别有效——它把「用户怎么问」映射到了「文档怎么分类」。</p>
        <h2>踩过的坑</h2>
        <p>坑一：改写漂移。第一版 prompt 没约束「不得改变业务实体」，模型把「退货流程」改成了「退款流程」，结果全偏。现在改写后做一次实体校验——原文里的编号和专名必须原样出现在每个改写式里，校验失败就丢弃该改写式。</p>
        <p>坑二：RRF 的 k 不是照抄默认就行。我一开始用 k=60，融合后 Top-5 里经常挤进只在一个改写式里排第 19 名的文档；调到 k=20 后单路高排名文档的权重更突出。Recall@5 只动了 0.01，但同事的主观感受变化很大——指标不是全部。</p>
        <p>坑三：别把「多召回」当「多相关」。4 路 Top-20 去重后有 47 篇，我差点全塞给模型做 rerank，token 会爆。最后 RRF 截断到 Top-15 再送 rerank，单请求 token 从 1.1 万降到 4300。</p>
        <h2>结论</h2>
        <p>三条结论：第一，<strong>查询改写解决的是词不对齐，不是文档缺失</strong>，先做失败分类再决定要不要改；第二，多查询改写 + RRF 是稳的收益，step-back 是性价比最高的那一档，HyDE 在我的工程文档场景是负优化，别看到论文就上；第三，改写本身要可缓存、可校验，否则延迟和漂移会吃掉全部收益。60 题评测集成了我唯一可信的判断依据，没有它我大概会凭「看起来搜得更全了」就把 HyDE 那版合进去。Recall@5 0.68 → 0.81 听着不大，换算成同事每天少翻三页搜索结果，值了。</p>
      `
    },
    {
      slug: "prompt-prefix-caching",
      category: "技术分享",
      tags: ["AI", "上下文缓存", "学习笔记"],
      date: "2026-11-27",
      title: "NPI 摘要的 system prompt 有 12000 token，一个空格让缓存命中率归零：前缀缓存踩坑记",
      excerpt: "服务商说「重复的系统提示词自动打折」，我接上后账单从 840 变 839，几乎没动。排查两天发现前缀里拼了当前时间戳，字节级不一致直接 0 命中——缓存比想象中脆弱得多。",
      reading: 9,
      content: `
        <p>NPI 的工艺卡摘要 system prompt 很长：角色设定、8 个字段的抽取规则、12 个 few-shot 示例、输出格式约束，加起来约 12000 token。每次调模型都要重新喂一遍，200 份工艺卡就是 240 万输入 token。看到服务商支持 prompt prefix caching（缓存命中的输入 token 按 1/10 计费），我以为改个参数就能省 90%。接上第一周账单从 840 块变成 839 块——几乎没动。查了两天才找到原因，这篇完整记下。</p>
        <h2>前缀缓存不是语义缓存：它比的是字节，不是意思</h2>
        <p>先厘清一个我一开始搞混的概念。语义缓存是把「意思相近的问答」复用之前的回答；前缀缓存是把「一模一样的提示词前缀」在服务端存下来，下次请求只要开头那段字节完全相同，就直接复用已处理的 KV，命中部分的输入 token 打 1 折。<strong>它不做任何语义匹配，一个空格、一个换行、一个字段顺序不同，就算 miss</strong>。这个区别决定了后面所有的坑。</p>
        <h2>第一版：接了缓存，命中率 0%</h2>
        <p>我按文档在请求里加了缓存断点，跑了一批测试，响应 usage 里的 <code>cache_read_input_tokens</code> 一直是 0。翻请求日志发现，我的 system prompt 模板里拼了一行 <code>generated at 2026-11-20 09:31:42</code>——为了排查方便加的时间戳。每次请求这一行都不同，整个前缀从那行起就对不上，缓存永远 miss。删掉时间戳后，同一批请求的 <code>cache_read_input_tokens</code> 变成 11800，命中率从 0% 到 92%（剩下 8% 是字段集不同的请求）。</p>
        <pre><code>def build_system_prompt(rules, examples):
    stable = render_rules(rules)          # 角色 + 8 个字段规则，约 6800 token
    variable = render_examples(examples)  # 12 个 few-shot，放断点之后
    return [
        {"type": "text", "text": stable,
         "cache_control": {"type": "ephemeral"}},
        {"type": "text", "text": variable},
    ]

usage = resp["usage"]
cached_ratio = usage["cache_read_input_tokens"] / usage["input_tokens"]
if cached_ratio < 0.6:
    alert("prefix cache degraded: %.2f" % cached_ratio)</code></pre>
        <p>还有个教训：<strong>断点要落在「稳定且足够长」的文本末尾</strong>。服务商要求缓存段至少 1024 token，我最初把断点放在只有 400 token 的角色设定后面，直接收到 400 报错 <code>cache_control blocks must be at least 1024 tokens</code>。把角色设定 + 8 个字段规则（合计约 6800 token）合成第一段才通过。</p>
        <h2>工具定义的位置也能毁掉缓存</h2>
        <p>第二个坑更隐蔽。我给摘要任务配了 3 个工具（查工艺参数、查变更记录、写库），工具定义默认被序列化在 system prompt 之后、用户消息之前。分批请求里我按阶段动态裁剪工具——A 阶段只给 2 个，B 阶段给 3 个。结果 B 阶段永远 miss，因为工具定义插在缓存前缀和用户消息之间，序列一变后面全失效。<strong>解法是工具定义固定全量，本阶段可用哪些工具改用 prompt 里的文本说明</strong>，让字节序列保持稳定。改完 B 阶段命中率也从 0% 上到 90%。</p>
        <h2>TTL 5 分钟：低峰期反而更贵</h2>
        <p>缓存有 TTL，服务商默认 5 分钟（可配 1 小时但要贵 1.15 倍）。凌晨批量跑没问题，白天人工触发的摘要往往间隔超过 5 分钟，缓存全过期，命中率掉到 40%。更坑的是写入缓存本身加价（我这边写缓存 token 按 1.25 倍计费），命中率低于约 60% 时，前缀缓存反而比不用更贵。我把调用按时间聚成 4 分钟一批后，命中率回到 88%，月账单从 840 降到 310 块。关键认知是：<strong>缓存不是「开了就省」，是要算命中率门槛的</strong>。</p>
        <h2>踩过的坑</h2>
        <p>坑一：只看请求数算命中率。92% 看着很美，实际命中的 token 只占总输入的 71%——有些请求前缀短、用户消息长。现在我自己记 <code>cached_tokens / input_tokens</code> 这个比值，低于 60% 就报警。</p>
        <p>坑二：改了 few-shot 的顺序，顺手把「输出格式约束」从示例后挪到了示例前，那一段又变进缓存段，字节全变，命中率归零一整天。规则很简单：<strong>缓存段一旦上线就冻结，任何改动都当作新版本重新预热</strong>。</p>
        <h2>结论</h2>
        <p>前缀缓存是个「细节全在字节里」的优化。三条结论：第一，把前缀当成不可变常量来设计，别拼时间戳、别拼随机 id、别动态裁剪工具；第二，断点要落在稳定且超过最低 token 门槛的位置；第三，算清命中率门槛和 TTL，低峰期宁可关掉缓存。做完后 NPI 的 12000 token system prompt 从每份全价变成每份 1 折，月账单 840 → 310。这个优化没有新增任何模型能力，纯粹是把「重复的东西别重复算」做到了字节级。</p>
      `
    },
    {
      slug: "llm-fault-tolerance",
      category: "技术分享",
      tags: ["AI", "容错", "学习笔记"],
      date: "2026-11-26",
      title: "给 NPI 批量摘要加了容错层：一次 503 让 200 份工艺卡全崩，逐条落库 + 幂等键后失败率 3.1%→0.2%",
      excerpt: "我原以为「多试几次」就等于稳，结果一次全量重试把网关打挂、账单翻倍。真正的容错不是消灭失败，而是在预算内可控地失败，并且失败不留副作用。",
      reading: 11,
      content: `
        <p>NPI 系统里有个批量摘要任务：把新上传的 200 份工艺卡交给模型，每份抽出「关键工艺参数 + 变更点」存进数据库。这个任务跑在 waitress 服务里，凌晨定时执行。上周三它第一次全线崩了——跑到第 137 份时模型服务返回 503，异常一路冒泡，批处理直接退出，前 136 份已经生成的摘要也没来得及落库，因为我把写入放在循环最后统一提交。第二天主管问「昨晚的摘要呢」，我只能回答「重跑」。这篇记下我怎么给这条链路补上容错层，把失败率从 3.1% 压到 0.2%。</p>
        <h2>第一次崩溃：一次 503，200 份全军覆没</h2>
        <p>最初的循环是「调模型 → 拿到结果 → 存内存列表 → 循环结束统一入库」。这个结构有两个致命问题：一是没有任何超时和重试，模型服务抖一下整个任务就中断；二是结果攒在内存里，中断即全丢。当晚的日志只有一行 <code>HTTPError: 503 Service Unavailable</code>，没有 trace，也没有已完成的进度。我盯着空数据库看了十分钟，才接受「200 份要重来」这个事实。</p>
        <p>更糟的是，重跑时前 136 份也重新调了一遍模型——同样的输入、同样的输出，白烧了一轮 token。那天我才明白：<strong>容错的第一步不是「失败后怎么办」，而是「失败时已经付出的代价能不能保住」</strong>。</p>
        <h2>天真重试：账单翻倍，还差点把网关打挂</h2>
        <p>我第一反应是加个重试循环：<code>for i in range(5): try: ... except: continue</code>。跑了一晚，摘要是齐了，但账单从平时的 40 块涨到 93 块。查日志发现，模型服务当时处于半不可用状态，每次 503 我都立刻重试，5 次请求在 2 秒内全打过去，等于给一个已经喘不过气的服务又补了 4 刀。这就是重试最反直觉的地方：<strong>重试不会凭空消灭失败，它只是把失败复制到更多请求上</strong>。</p>
        <p>退避 + jitter 的细节我在《模型路由与限流》那篇写过，这里不再重复。这篇我把重点放在另外两件更少被提起的事：预算和幂等。</p>
        <h2>超时预算分层：别用一个 timeout 走天下</h2>
        <p>我原来只设了一个 <code>timeout=30</code>，结果一次卡住的请求能拖死整批。改成三层预算后，单次调用的「最坏耗时」变成可预测的：</p>
        <pre><code>class LLMCallBudget:
    def __init__(self, connect=2.0, read=8.0, total=12.0, max_retry=2):
        self.connect = connect   # TCP/TLS 握手上限
        self.read = read         # 单次响应读取上限
        self.total = total       # 含重试的整体预算
        self.max_retry = max_retry

    def call(self, client, payload):
        deadline = time.monotonic() + self.total
        for attempt in range(self.max_retry + 1):
            left = deadline - time.monotonic()
            if left <= 0:
                raise BudgetExceeded("total budget exhausted")
            try:
                return client.chat(
                    payload,
                    timeout=(self.connect, min(self.read, left)),
                )
            except (ReadTimeout, HTTPError) as e:
                if attempt == self.max_retry or (isinstance(e, HTTPError) and e.code == 400):
                    raise
                # 400 是请求本身错，重试无意义；其余只在剩余预算内退避重试
                backoff = min(0.5 * 2 ** attempt, left)
                time.sleep(backoff + random.uniform(0, 0.2))</code></pre>
        <p>关键点是 <code>left = deadline - time.monotonic()</code>：每次重试前先算剩余预算，不够就直接放弃，绝不「为了重试而重试」。整体预算 12 秒、最多 2 次重试意味着单份工艺卡最坏 12 秒必返回，200 份的上界就可控了。另外我把 400 排除在重试之外——请求本身有问题，重试一百次也是同样的 400。</p>
        <h2>熔断：别对已经挂掉的服务继续试</h2>
        <p>预算管的是单次调用，熔断管的是整条链路。我加了一个极简熔断器：滑动 30 秒内失败 5 次就打开，打开后 60 秒内直接抛 <code>CircuitBreakerOpen</code> 不再发请求，60 秒后放一个半开探测请求过去，成功就闭合、失败就再等 60 秒。</p>
        <pre><code>class CircuitBreaker:
    def __init__(self, window=30, threshold=5, cooldown=60):
        self.failures = deque()   # 最近失败时间戳
        self.opened_at = None

    def allow(self):
        if self.opened_at and time.time() - self.opened_at < self.cooldown:
            raise CircuitBreakerOpen("skip call, service likely down")
        return True

    def record(self, ok):
        now = time.time()
        if not ok:
            self.failures.append(now)
        self.failures = deque(t for t in self.failures if now - t <= self.window)
        if len(self.failures) >= self.threshold:
            self.opened_at = now</code></pre>
        <p>熔断上线后的第一次真实故障，它在第 3 次 503 就打开了，后面 63 份直接走降级路径，而不是傻等超时。这比「每份都重试 2 次再失败」省了将近 4 分钟。</p>
        <h2>幂等键：重试绝不能重复入账</h2>
        <p>还有一个隐蔽的坑：一次调用超时了，但服务端其实已经处理完并返回了结果，只是响应在网络里丢了。客户端重试就成了重复请求，摘要会被写入两次——数据库里出现两条一样的工艺卡摘要。我的解法是每次调用生成幂等键 <code>idempotency_key = sha1(part_no + stage + content_hash)</code>，服务端和本地各存一张去重表，重复键直接返回第一次的结果。这样「重试」这个动作在语义上就安全了。</p>
        <h2>踩过的坑</h2>
        <p>坑一：降级路径不能也调模型。我一开始降级是「换个便宜模型再试一次」，结果模型服务整体故障时便宜模型也挂，等于没降。现在降级改成「返回上一版人工确认过的摘要 + 标记 stale」，彻底不依赖模型。</p>
        <p>坑二：幂等键里别放时间戳。我第一版把当前时间拼进键，等于每次重试都是新键，去重表完全失效。键只能由输入的业务字段构成。</p>
        <p>坑三：把「部分成功」当成失败。200 份里成功 197、失败 3，我原来整个任务标红重跑，现在改成逐条记录状态，只重跑失败的那 3 份——这才是容错该有的颗粒度。</p>
        <h2>结论</h2>
        <p>这次最大的认知修正是：<strong>容错不是「多试几次」，而是「在预算内、可控地失败，并且失败不发生副作用」</strong>。我最后落地的四层是——分层超时给上界、退避重试不发疯、熔断保护下游、幂等键保证重试安全；再加上逐条落库和只重跑失败项，把失败率从 3.1% 压到 0.2%，凌晨再也没让我重跑过整批。下次再有人说「加个重试就好了」，我会先问：预算多少？幂等怎么保证？</p>
      `
    },
    {
      slug: "pii-redaction-before-api",
      category: "技术分享",
      tags: ["AI", "数据安全", "实践"],
      date: "2026-11-26",
      title: "日报发给云端模型前我先做了一层脱敏：正则 + 本地小模型双通道，泄露 0 例但回填踩了四个坑",
      excerpt: "全量打码保住了合规却毁掉了摘要——18 个「某某」分不清谁干了什么。改成「可逆占位符 + 映射表回填」后，模型能区分人与项目，真值却一步也没出域。",
      reading: 10,
      content: `
        <p>工作日报系统每周要做一件事：把 180 份员工日报汇总成一页周报。日报原文里全是姓名、工号、手机号、项目代号，还有偶尔顺手写进去的客户名。把这些原文直接贴给云端模型，我心里不踏实——不是怕模型泄露，是怕「数据出域」这件事本身过不了合规。但全打码又不行，我试过把手机号和姓名一律替换成星号，结果模型生成的周报里全是「某同事在某项目完成了某工作」，主管看完只回了我两个字：重写。这篇记下我最后落地的「脱敏—映射—回填」三段式，以及回填踩的坑。</p>
        <h2>第一版：全量打码，摘要废了</h2>
        <p>最初我用一组正则把手机号、工号、邮箱全换成星号串，姓名用「某某」代替。跑出来的周报我看了想笑：18 个「某某」在同一个项目里干活，根本分不清谁做了什么。更糟的是，项目代号被替换后，模型失去了区分业务线的能力，把三条不同产品线的进展揉成了一段。这次失败给了我一个明确的判断标准：<strong>脱敏的目标不是「看不见」，而是「不可识别但仍可区分」</strong>——同一个人跨日报要能对应上，不同人不能被混为一谈。</p>
        <h2>双通道识别：正则抓结构化，小模型抓上下文</h2>
        <p>我把 PII 分成两类。结构化的一类（手机号、工号、邮箱、身份证）格式固定，用正则就够了；上下文的一类（人名、项目代号、客户名）没有固定格式，得靠一个本地小模型做 NER。两条通道合并成一张「待脱敏清单」，再去重、去嵌套（比如手机号里嵌套的工号片段）。</p>
        <pre><code>PII_PATTERNS = {
    "PHONE":   re.compile(r"(?<![0-9])1[3-9][0-9]{9}(?![0-9])"),
    "EMP_ID":  re.compile(r"E[0-9]{5,6}"),
    "EMAIL":   re.compile(r"[A-Za-z0-9._+-]+@[A-Za-z0-9-]+[.][A-Za-z]{2,}"),
    "ID_CARD": re.compile(r"(?<![0-9])[0-9]{17}[0-9Xx](?![0-9])"),
}

def redact(text, ner_model):
    hits = []  # (start, end, type)
    for typ, pat in PII_PATTERNS.items():
        hits += [(m.start(), m.end(), typ) for m in pat.finditer(text)]
    for ent in ner_model(text):
        if ent.label_ in ("PERSON", "PROJECT", "ORG"):
            hits.append((ent.start_char, ent.end_char, ent.label_))
    return merge_overlaps(sorted(hits))  # 长片段优先，去嵌套</code></pre>
        <p>我拿 80 份脱敏日报做了对照：纯正则召回 92%，漏掉的主要是人名和项目代号；加上本地 NER 小模型后召回 98.6%，剩下 1.4% 是一些缩写代号（比如 X374X 这种项目代号），后来我加了一个项目代号词典补上。</p>
        <h2>可逆映射表：脱敏—分析—回填</h2>
        <p>核心设计是用占位符代替真值，占位符长这样：<code>⟦PERSON_3⟧</code>、<code>⟦PHONE_1⟧</code>。本地保存一张「占位符 → 真值」的映射表，绝不外传。流程是：原文先脱敏成占位符文本 → 把占位符文本发给模型做摘要 → 拿回摘要后在本地把占位符回填成真值（或回填成脱敏后的代号，取决于给谁看）。</p>
        <pre><code>def make_placeholders(text, hits):
    mapping = {}
    parts, last = [], 0
    for start, end, typ in hits:
        parts.append(text[last:start])
        key = "⟦" + typ + "_" + str(len(mapping)) + "⟧"
        mapping[key] = text[start:end]
        parts.append(key)
        last = end
    parts.append(text[last:])
    return "".join(parts), mapping   # mapping 只留本地

def restore(summary, mapping):
    for key, value in mapping.items():
        summary = summary.replace(key, value)
    return summary</code></pre>
        <p>这样模型看到的是结构完整的文本——「⟦PERSON_3⟧ 在 ⟦PROJECT_1⟧ 完成了 X」，能区分人、能区分项目，但拿不到任何真值。80 份日报跑下来，周报质量回到全量打码前的水平（主管盲评 4.3/5），而外发文本里 PII 泄露 0 例。</p>
        <h2>踩过的坑</h2>
        <p>坑一：模型会改写占位符。有一版输出里 <code>⟦PERSON_3⟧</code> 变成了方括号包住的形式，或者被拆成两半，回填直接失效。我在 prompt 里明确要求「原样保留占位符标记，不得改写」，并在回填前做一次正则归一，把常见变体修回标准占位符。</p>
        <p>坑二：占位符比原词长，token 反而涨了。手机号 11 位换成一个占位符有近 10 个字符，token 没省反而略增。如果对成本敏感，可以用更短的占位符，但可读性会下降，这是个取舍。</p>
        <p>坑三：流式输出回填会撕裂。占位符是逐字到达的，边流边回填会在标记只到一半时匹配失败。我改成「流式阶段不回填，等整段生成完再一次性回填」，牺牲了一点实时性，换正确性。</p>
        <p>坑四：映射表别写进日志。我一度把映射表打进 debug 日志排查问题，那等于脱敏全白做——真值又回到日志里了。现在映射表只存在内存，任务结束即销毁。</p>
        <h2>结论</h2>
        <p>这次的结论是：<strong>敏感数据出域前，脱敏要做成「可逆的占位符」，而不是「不可逆的打码」</strong>。打码保住了合规却毁掉了语义；占位符既能让模型正常分析，又能把真值锁在本地，回填后读者看到的是完整信息。代价是多维护一张映射表、多写一层回填逻辑，还要防住「模型改写占位符」「映射表进日志」这类细节。<strong>脱敏不是把信息抹掉，是把信息换一种只有你能还原的形式。</strong></p>
      `
    },
    {
      slug: "function-calling-strict-schema",
      category: "技术分享",
      tags: ["AI", "Function Calling", "学习笔记"],
      date: "2026-11-26",
      title: "给 PDF 工具箱接 Function Calling 抽发票字段：strict 模式下 5 个字段全返回 null，我差点以为是模型瞎了",
      excerpt: "以为一行 strict=true 就能保证字段齐全，结果先吃两个 400，又碰到「格式全对、值全错」。严格模式管得了格式，管不了语义——最后靠可空类型 + 逐字段校验才把准确率从 78% 拉到 96%。",
      reading: 10,
      content: `
        <p>PDF 工具箱里一直有个半成品功能：从报销发票里抽出金额、日期、供应商、税号，填进台账。第一版我用一句 prompt「请输出 JSON」让模型自己组装字段，格式飘得厉害——有时裹一层 markdown 代码块，有时把金额写成带人民币符号的字符串，有时干脆漏掉税号。这周我把它换成 Function Calling 的严格模式（Structured Outputs），以为一行 <code>strict=True</code> 就万事大吉，结果先撞了两个 400 报错，又发现严格模式救不了「格式全对、值全错」。这篇记下我踩的坑和最后落地的参数。</p>
        <h2>第一版：让模型「输出 JSON」，字段缺失率 22%</h2>
        <p>最早的实现是 prompt 末尾加一句「只返回 JSON，字段包括 amount、date、vendor、tax_id、invoice_no」。我拿 120 张真实发票（脱敏后）跑了一遍，字段完整率只有 78%：22% 的发票至少缺一个字段，其中税号缺失最严重，因为很多发票上写的是「统一社会信用代码」而不是「税号」，模型不会自动对应。那阵子我每天都写一堆正则去擦屁股——去掉代码块围栏、把「￥1,280.00」清洗成 1280.0、把中文日期转成 ISO 格式。这种「生成后清洗」的代码越堆越多，我意识到问题不在清洗，在于输出格式根本没有被约束。</p>
        <h2>严格模式：我以为一行参数就够了</h2>
        <p>Function Calling 配 <code>strict=True</code> 后，服务端会保证模型输出严格符合我给的 JSON Schema——字段名、类型、必填项都不会跑偏，理论上我那些清洗代码全可以删。于是我把 schema 写好后直接调用，结果收到两个 400：</p>
        <pre><code>400 Invalid 'tools[0].function.parameters':
    expected schema to have 'additionalProperties' set to 'false'
400 Invalid function_call:
    'tools[0].function.parameters.properties.amount' must be required
    in the 'required' array when strict mode is enabled</code></pre>
        <p>这两个报错把严格模式的两条硬规矩摆到了台面上：<strong>所有字段都必须列进 required，且必须显式声明 additionalProperties=false</strong>。它不允许「可选字段」这种模糊状态，因为约束引擎要保证输出结构完全确定。我一开始把 tax_id 设成可选（有些发票确实没有），想靠 omit 表达「没抽到」，这在严格模式下直接被拒。</p>
        <p>解法是用可空类型替代「可选字段」：字段照旧全部 required，但类型写成 <code>["string", "null"]</code>，抽不到就显式返回 null。这反而是个好事——下游再也不用区分「字段不存在」和「字段为 null」，两种状态统一了。</p>
        <pre><code>INVOICE_TOOL = {
    "type": "function",
    "function": {
        "name": "extract_invoice",
        "description": "从发票文本中抽取结构化字段，抽不到填 null，不要猜测。",
        "parameters": {
            "type": "object",
            "properties": {
                "amount":   {"type": ["number", "null"], "description": "价税合计数值，纯数字"},
                "date":     {"type": ["string", "null"], "description": "开票日期 YYYY-MM-DD"},
                "vendor":   {"type": ["string", "null"], "description": "销售方名称"},
                "tax_id":   {"type": ["string", "null"], "description": "销售方统一社会信用代码"},
                "invoice_no": {"type": ["string", "null"], "description": "发票号码"}
            },
            "required": ["amount", "date", "vendor", "tax_id", "invoice_no"],
            "additionalProperties": False
        },
        "strict": True
    }
}</code></pre>
        <h2>严格模式管格式，管不了语义</h2>
        <p>接上严格模式后，格式问题一夜消失：120 张发票的输出全部合规，可以按字段名直接取值，清洗代码删了六十多行。但我高兴得太早——抽查发现有一张发票的 <code>amount</code> 填了 128.0，而票面价税合计是 1280.0，少了一位。格式完全合法，类型也对，值却是错的。还有一张把「开票日期」当成了「校验码日期」。</p>
        <p>这就是我这次最大的认知修正：<strong>严格模式保证的是「输出的形状」，不是「输出的内容」</strong>。模型依然可能在合法的结构里填一个错误的值。所以校验不能省，但要换一种校验——不再是修格式，而是查语义。我加了两道程序侧的检查。</p>
        <pre><code>def validate_invoice(data, raw_text):
    errs = []
    if data["amount"] is not None and data["amount"] <= 0:
        errs.append("amount_nonpositive")
    if data["date"] and not re.match(r"^20\\d{2}-\\d{2}-\\d{2}$", data["date"]):
        errs.append("date_bad_format")
    if data["tax_id"] and len(data["tax_id"]) not in (18, 20):
        errs.append("tax_id_bad_length")
    # 数值必须能在原文里找到对应数字串，防止少一位/多一位
    if data["amount"] is not None:
        cand = {f"{data['amount']:.2f}", f"{data['amount']:.0f}"}
        if not any(c in raw_text for c in cand):
            errs.append("amount_not_in_source")
    return errs</code></pre>
        <p>其中 <code>amount_not_in_source</code> 这条最管用，它专门抓那种「格式对、数字错一位」的情况。命中校验的发票不自动入账，转人工复核队列。120 张跑下来，字段完整率从 78% 升到 100%（缺字段变显式 null），准确率（值也对）从 78% 升到 96%，剩下 4% 全被校验拦下来转人工，没有一个错误值流进台账。</p>
        <h2>踩过的坑</h2>
        <p>坑一：strict 模式下不支持 <code>description</code> 之外的复杂 schema 特性。我一开始想用 <code>pattern</code> 约束日期格式，返回报错 <code>Unsupported parameter: 'pattern' is not supported with strict mode</code>。格式校验只能挪到应用层自己做，上面那段正则就是这么来的。</p>
        <p>坑二：枚举字段的幻觉。我给发票类型加了 enum <code>["增值税专用发票", "普通发票"]</code>，以为能把类型锁死。结果模型对看不清的票会「猜一个最像的」填进去——enum 只会限制取值范围，不会阻止模型在范围内瞎选。后来我给 enum 加了一个显式的 <code>"无法识别"</code> 选项，看不清就选它，误判率从 9% 降到 2%。</p>
        <p>坑三：并行抽多张发票时我用了同一个工具定义、把 20 张票拼在一条消息里，结果模型只返回了一个函数调用。Function Calling 一次可以返回多个 call，但前提是得在 prompt 里明确要求「对每张发票各调用一次」，并且用 <code>parallel_tool_calls=True</code>。加上之后才真正并行，20 张票的耗时从串行 42 秒降到 6 秒。</p>
        <h2>结论</h2>
        <p>这次的结论有点反直觉：<strong>Function Calling 的严格模式解决的是「输出能不能被程序用」，不是「输出对不对」</strong>。它值钱的地方在于把字段缺失率从 22% 干到 0、把六十多行清洗代码删掉；而值错的问题，还得靠领域校验和「数字必须能在原文找到」这类硬规则去兜。我现在的实现是三层：schema 约束形状、可空类型表达缺失、应用层校验语义，出错的转人工。<strong>别指望一个 strict 参数替代全部工程质量。</strong></p>
      `
    },
    {
      slug: "llm-as-judge-calibration",
      category: "技术分享",
      tags: ["AI", "评测", "实践"],
      date: "2026-11-26",
      title: "让模型给工作日报打分，和人工评分相关性只有 0.42：加了锚点和位置对调后到 0.79",
      excerpt: "用 LLM 当裁判评周报质量，分数看着挺合理，一对照人工评分几乎不相关。位置、长度、自我偏好三个偏见轮番上阵，最后靠 rubric 锚点 + 顺序对调把它校准到能用。",
      reading: 11,
      content: `
        <p>工作日报系统里有个需求：每周要评出「主动性最强」的员工，靠主管人工读 180 份日报，两天才能出结果。我想偷个懒——让模型读一遍直接打分。第一次跑出来的分数看着很像那么回事，1 到 5 分均匀分布，还写了点评。直到我把主管的盲评结果拿出来对照，Spearman 相关系数只有 0.42，基本等于随机排序。这篇记下我怎么把一个「看起来很懂」的 LLM 裁判，校准到一个勉强可信的评分器。</p>
        <h2>第一版：一句「打个分」，分数全挤在 4 分</h2>
        <p>我的 prompt 只有一句：「请评估这份周报的主动性，打 1-5 分并说明理由。」跑完 180 份，我做了个直方图，发现 71% 的周报都得了 4 分，1 分和 5 分各只有两三份。模型对「主动性」这种抽象维度的判断，退化为一种保守的默认打分——它不敢给低分，也不轻易给满分。更糟的是和主管盲评对照后相关性只有 0.42。那一刻我意识到，<strong>模型不是在评分，它是在表演评分</strong>。</p>
        <h2>三个偏见轮番上阵</h2>
        <p>我拿 40 份有人工分数的样本做诊断，找出三个系统性偏见。一是<strong>位置偏见</strong>：同一份周报放在对比列表的第一个，比放在第三个平均多得 0.6 分——模型倾向于给靠前的选项更高分。二是<strong>长度偏见</strong>：把一份普通周报机械地扩写（复制粘贴凑字数）后，分数从 3.1 涨到 4.2，而内容质量没变。三是<strong>自我偏好</strong>：如果 prompt 里带了「这是 AI 辅助生成的周报」这类字样，评分会偏高一点点，因为模型对自己的输出风格更熟悉。三个偏见叠在一起，相关性 0.42 就不奇怪了。</p>
        <h2>第一剂药：rubric 加锚点样例</h2>
        <p>我不再问「打分」，而是先定义什么叫 1 分、什么叫 5 分——写一版评分细则（rubric），每个分数档配一段真实的历史日报片段作为锚点。让模型和这些锚点比，而不是凭空给分。这一版 prompt 里有将近 900 字的细则和 5 个锚点样例，token 成本涨了，但分数分布终于拉开了，相关性从 0.42 升到 0.61。</p>
        <pre><code>RUBRIC = """你是日报评审员。按以下锚点给「主动性」打分(1-5)：
1分：只罗列被动完成的任务，无问题无思考。例：「今日完成A、B任务。」
3分：完成工作并记录问题，但无改进动作。例：「完成A，遇到B异常，已反馈。」
5分：主动发现问题并推动闭环，有量化结果。例：「发现良率下降3%，自行排查定位夹具磨损，更换后恢复，已同步SOP。」
先逐条对照锚点说明匹配理由，再给分。只输出 JSON。"""</code></pre>
        <p>有个细节值得记：我先让模型写「匹配理由」再给分，而不是直接给分，这个「先解释后结论」的顺序让相关性又涨了 0.04。模型一旦先把原文证据摆出来，就不太好意思凭印象乱给分了。</p>
        <h2>第二剂药：位置对调 + 长度归一</h2>
        <p>针对位置偏见，我用了最笨也最有效的办法：每份周报评两遍，一遍放列表第一、一遍放最后，取两次分数的平均值。成本翻倍，但位置带来的 0.6 分偏差基本被抵消。针对长度偏见，我在送进模型前把每份日报截断到 800 字（超出部分只保留带数字和动词的句子），避免「字数多=分高」的假象。</p>
        <pre><code>def judge_report(report, rubric, client):
    def score(text, order):
        msgs = [{"role": "system", "content": rubric},
                {"role": "user", "content": json.dumps({
                    "target": text,
                    "anchors": ANCHORS,
                    "order": order
                }, ensure_ascii=False)}]
        out = client.chat.completions.create(
            model="judge-model", temperature=0, messages=msgs)
        return json.loads(out.choices[0].message.content)["score"]
    # 同一份评两次，位置互换取均值，抵消位置偏见
    a = score(normalize_len(report), "first")
    b = score(normalize_len(report), "last")
    return (a + b) / 2</code></pre>
        <h2>校准：拿人工盲评当尺子</h2>
        <p>最后一步是校准。我让两位主管对 40 份日报独立盲评，取两人一致的部分当金标准，然后调 rubric 的锚点和 prompt，看相关系数怎么变。过程是纯工程式的迭代：改一版，跑一遍 40 份，算一次 Spearman。最终 0.42 → 0.61（加锚点）→ 0.72（先解释后给分）→ 0.79（位置对调 + 长度归一）。剩下的 0.21 差距主要来自「主管知道某员工这周在做难项目」这类模型拿不到的上下文——这部分我认为不该强求消除，评分器本来就该只评文本里写得出来的东西。</p>
        <h2>踩过的坑</h2>
        <p>坑一：我用生成周报的那个模型去评周报，后来发现它对自家文风有明显偏爱，换成另一个厂商的模型当裁判后相关性涨了 0.05。<strong>裁判要和被评对象解耦。</strong>坑二：<code>temperature</code> 忘设成 0，同一份日报两次评出 3 分和 5 分，相关系数直接崩。坑三：金标准本身不可靠——两位主管盲评的一致率只有 68%。我又加了一轮讨论定标，把分歧样本剔掉后才敢当尺子用。<strong>尺子本身歪的时候，校准出来的结果只会更歪。</strong></p>
        <h2>结论</h2>
        <p>用 LLM 当裁判不是「让它打个分」这么简单，它更像一个需要校准的测量仪器。这次最大的收获是：<strong>LLM 评分天然带着位置、长度、自我偏好三种系统误差，不校准的话，它给出的分数只是「像分数」的文本而已。</strong>rubric 锚点解决标准模糊，位置对调解决顺序偏见，长度归一解决字数幻觉，人工盲评做最终标尺。现在这个评分器只用来做初筛排名，最终决定仍由主管拍板——把模型放在「减少 80% 阅读量」的位置，而不是「代替人判断」的位置，这才是对它能力的正确估计。</p>
      `
    },
    {
      slug: "vector-db-hnsw-tuning",
      category: "技术分享",
      tags: ["AI", "向量检索", "学习笔记"],
      date: "2026-11-25",
      title: "给 file-manager 挑向量库：HNSW 的 M 从 16 调到 48，召回率 0.83→0.97，内存也翻了一倍",
      excerpt: "向量库默认参数跑出来的召回率只有 83%，我还以为是 embedding 模型不行。拿暴力检索当标准答案建了评测脚本才发现，M、efConstruction、efSearch 三个旋钮各管一头；最后没选最高的那组参数，而是选了性价比那组。",
      reading: 10,
      content: `
        <p>file-manager 的「智能检索」上线三个月，用户反馈一直很分裂：搜「上个月那份供应商报价单」能命中，搜「去年售后换过货的那批图纸」就找不到。我一直以为是 embedding 模型选错了，差点又去换模型。直到我写了个脚本，把 8.2 万个文件的向量做暴力检索当标准答案，才发现真正的瓶颈在向量索引的参数上——我用的 pgvector 默认配置，召回率只有 0.83。这篇文章记录我怎么把召回率调到 0.94，同时没让内存和延迟失控。</p>
        <h2>从暴力检索开始：先有标准答案再谈优化</h2>
        <p>file-manager 的文件索引早期是纯 numpy：把 8.2 万个 768 维向量堆成矩阵，查询时算一次余弦相似度。文件少的时候很香，1.2 万份时 P99 只要 180ms。涨到 8.2 万份后 P99 冲到 4.2 秒，前端直接转圈超时。但暴力检索有个不可替代的价值：它的结果是 100% 准确的。我用它当 ground truth，后面所有近似检索的召回率都拿它当分母。这一步是关键的——没有它，我调了半个月参数都只能靠「感觉搜得更准了」。</p>
        <h2>HNSW 三个旋钮，我一开始一个都没动</h2>
        <p>换成 pgvector 的 HNSW 索引后，我用的是默认值：<code>M=16</code>、<code>ef_construction=64</code>，查询时没设 <code>hnsw.ef_search</code>（默认 40）。跑评测脚本，Top-10 召回率 0.83——也就是暴力检索能找到的 10 个文件，它平均只找到 8.3 个。查文档才搞懂三个参数的含义：<strong>M</strong> 是每个节点连接的邻居数，决定图的密度和内存；<strong>ef_construction</strong> 是建索引时候选邻居池大小，决定图的质量；<strong>ef_search</strong> 是查询时候选集大小，决定精度和延迟。三者不是越高越好，而是分别花在构建时间、内存、查询延迟上。</p>
        <pre><code>-- file-manager 最终采用的建索引语句
CREATE INDEX ON file_vectors
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 32, ef_construction = 128);

-- 查询时按需抬高候选集，别全局设高
SET hnsw.ef_search = 128;
SELECT file_id, embedding &lt;=&gt; $1 AS distance
FROM file_vectors
ORDER BY embedding &lt;=&gt; $1
LIMIT 10;</code></pre>
        <p>这里踩了第一个坑：我第一次建索引时维度写错了，报错 <code>ERROR: expected 768 dimensions, not 1024</code>。原因是嵌入模型从 bge-small（768 维）换到 bge-base（1024 维）后，旧向量没清干净，混了一批 768 维进去。教训是向量维度和模型必须绑定版本号，换模型就得重建表，不能原地追加。</p>
        <h2>拿数字说话：我跑了 12 组参数组合</h2>
        <p>我固定 8.2 万向量、200 条真实查询，暴力检索结果当标准答案，每组参数跑一遍算 Top-10 召回率和 P99 延迟，同时记录索引文件体积。结果很直观：M=16 那组召回 0.83、P99 21ms、索引 180MB；M=48、ef_search=200 那组召回 0.97、P99 96ms、索引 410MB；中间 M=32、ef_construction=128、ef_search=128 那组召回 0.94、P99 47ms、索引 260MB。最高那组确实最准，但延迟翻了 4.5 倍、内存翻了 2.3 倍，对用户几乎无感知的那 0.03 召回，不值这个代价。</p>
        <pre><code>def recall_at_k(queries, truth, index, k=10, ef_search=128):
    """用暴力检索结果 truth 当标准答案，算近似检索的 Top-K 召回率。"""
    index.set_ef(ef_search)
    hits = 0
    for q, gold in zip(queries, truth):
        pred = {r.id for r in index.search(q, k)}
        hits += len(pred &amp; set(gold[:k])) / k
    return hits / len(queries)

# 12 组参数跑完写入 CSV：m, ef_c, ef_s, recall, p99_ms, index_mb</code></pre>
        <h2>量化兜底：内存再砍四倍，召回只掉 0.02</h2>
        <p>8.2 万份文件索引 260MB 还能接受，但我规划到 50 万份时得 1.6GB，服务器内存吃紧。最后加了 int8 标量量化（scalar quantization），把 float32 向量压成 int8，索引体积降到 68MB，召回率从 0.94 掉到 0.92。这个 0.02 的代价我认了——对用户来说，搜索结果里少出现一篇边缘文件，远没有「搜不出来」那么刺眼。配合前面那组参数，最终配置是 M=32 + ef_construction=128 + ef_search=128 + int8 量化，P99 48ms、召回 0.92。</p>
        <h2>结论</h2>
        <p>向量库调优的第一步不是调参，是先造一把尺子：用暴力检索算出标准答案，后面每一次调整才有据可依。M、ef_construction、ef_search 分别花在内存、构建时间、查询延迟上，最优解不是把它们拉满，而是找到业务能接受的延迟和内存边界内的最高召回。我现在把这套评测脚本放进 CI，每次换 embedding 模型或改索引参数都自动跑一遍——那句「感觉搜得更准了」，从此不再出现在我的周报里。</p>
      `
    },
    {
      slug: "agent-memory-layers",
      category: "技术分享",
      tags: ["AI", "Agent", "实践"],
      date: "2026-11-25",
      title: "AI 图片编辑器聊到第 40 轮就「失忆」：记忆拆成三层后，token 从 2.8 万压到 6 千",
      excerpt: "把对话全塞进上下文，模型先报 8192 token 超限；改成滑动窗口又丢了「第一张图」。最后发现自由文本摘要会把「画笔 32px」这类关键参数抹掉，改成结构化操作日志 + 三层记忆才真正解决。",
      reading: 9,
      content: `
        <p>我在做的 AI 图片编辑器有个多轮编辑场景：用户先说「把这只猫的亮度调高 20」，再说「背景换成蓝色」，最后来一句「把刚才那只猫再调亮一点」。前两轮没问题，到第 40 轮左右，模型开始把「刚才那只猫」认成另一张图，甚至报出 <code>This model's maximum context length is 8192 tokens. However, you requested 28431 tokens</code>。这一篇记录我怎么把「记忆」这件事拆开处理，把每轮请求 token 从 2.8 万压到 6 千，指代消解准确率从 61% 提到 89%。</p>
        <h2>先试滑动窗口：省了 token，丢了历史</h2>
        <p>最直觉的做法是只保留最近 N 轮对话。我设成最近 6 轮，token 稳稳落在预算内，但用户一句「把第一张图恢复原样」直接把模型问住了——第一张图在 30 轮之前，早被窗口切掉。我试过把 N 提到 20，token 又回到 1.9 万，而且中间那些轮次里夹着大量「嗯」「再亮一点」的无效上下文，模型反而更容易被干扰。滑动窗口解决的是长度问题，不是记忆问题。</p>
        <h2>再试全量摘要：参数被「总结」没了</h2>
        <p>第二版我让模型把历史对话压缩成一段摘要，每轮带上去。token 是省下来了，但出现了一个反直觉的坑：<strong>摘要天然会抹掉精确参数</strong>。原始对话里的「画笔大小 32px、坐标 (412, 287)」被总结成「用户调整了画笔」，后面用户说「把刚才那笔再放大一点」，模型已经不知道「刚才那笔」是 32px 还是 12px，只能瞎猜。我做过一次统计：摘要版保留了 71% 的编辑意图，却只保留了 23% 的具体参数。这让我意识到，编辑类 Agent 的记忆不能是自然语言，得是结构化记录。</p>
        <pre><code>// 结构化操作日志：参数原样保留，不经过 LLM 摘要
{
  "turn": 17,
  "intent": "brightness",
  "target": "img_03_cat.png",
  "params": { "delta": 20, "brush_px": 32, "point": [412, 287] },
  "tool": "adjust_brightness",
  "ts": "2026-11-25T09:12:44+08:00"
}</code></pre>
        <h2>三层记忆：工作、情节、语义</h2>
        <p>最终方案是三层。第一层<strong>工作记忆</strong>：最近 3 轮原样保留，保证当前对话的自然衔接。第二层<strong>情节记忆</strong>：结构化的操作日志，每轮工具调用把目标文件、参数、时间戳记下来，不做摘要、原样存 SQLite。第三层<strong>语义记忆</strong>：把每轮的用户原话做 embedding，用户提到「刚才那只猫」时先检索最相关的历史轮次，把对应操作日志捞回来。三层拼起来送进模型：约 6 千 token，其中工作记忆 1.2 千、相关操作日志 2.8 千、图片元数据 2 千。</p>
        <pre><code>def build_context(user_msg, session):
    ctx  = session.recent_turns(3)                  # 工作记忆：原样
    hits = session.semantic_search(user_msg, k=4)   # 语义记忆：检索指代
    ops  = [session.op_log[h.turn] for h in hits]   # 情节记忆：结构化参数
    return render(ctx, ops, session.image_meta())</code></pre>
        <h2>踩过的坑：时间近不等于相关</h2>
        <p>语义检索第一版我只按余弦相似度排序，结果用户说「把第二张图的猫调亮」时，检索回来的全是最近几轮「猫」的对话，而不是第 2 张图那条。修法是把时间戳和当前图片 ID 作为重排信号：<code>score = 0.7 * cosine + 0.2 * recency + 0.1 * same_image</code>。加上这个后，指代消解准确率从 61% 提到 89%。剩下的 11% 主要是用户用了全新说法指代旧图（比如把「那只猫」说成「上次那个毛茸茸的」），这个我暂时没解，只能让模型反问确认。</p>
        <h2>结论</h2>
        <p>Agent 的「记忆」不是一个上下文窗口能解决的：长度要靠分层压缩，指代要靠检索，精确参数要靠结构化存储。最关键的反直觉结论是——<strong>对编辑类任务，摘要是有损的，宁可存结构化日志也别存自然语言总结</strong>。现在我把操作日志直接存进 SQLite，和图片版本一一对应，顺手把「撤销到第 N 步」这个功能也做了出来：它本来就是记忆系统的副产品。</p>
      `
    },
    {
      slug: "summarization-map-reduce",
      category: "技术分享",
      tags: ["AI", "摘要策略", "学习笔记"],
      date: "2026-11-24",
      title: "180 份日报汇总成一页月报：refine 跑了 9 分钟，层级 map-reduce 只要 63 秒",
      excerpt: "同一批 11.2 万字，map-reduce 快但把量产异常压成一句「略有波动」，refine 连贯却要等九分钟。顺着业务结构做层级归约后，关键事件保留率从 3/8 提到 8/8。",
      reading: 9,
      content: `
        <p>工作日报系统有个「月度总结」功能：把一个部门一个月的所有日报汇总成一份。上线后我一直不满意——周报还行，一到月度就变成一堆正确的废话，「本月各项工作有序推进」这种句子能出现七八次。我把 180 份日报（约 11.2 万字）丢给模型让它「总结成月度报告」，结果关键的那次量产异常被压得只剩一句「部分环节存在问题」。这不是模型不行，是我用错了摘要策略。我花了两天把三种长文摘要方案各跑了一遍，最后落到一个层级方案上。</p>
        <h2>三种策略，我一开始只会一种</h2>
        <p>我最早只会最笨的一种：把全部文本塞进一次调用。11.2 万字中文约合 16 万 token，别说 32k 窗口，就算分段喂进去，模型也会在长上下文里「迷失中间」——开头和结尾记得清楚，中间那批日报几乎不进输出。查资料后我才知道，长文摘要有三条成熟路线：<strong>map-reduce</strong>（先分块各自总结，再汇总）、<strong>refine</strong>（逐块滚动改写，每次带上之前的摘要）、<strong>hierarchical</strong>（分层归约，逐层压缩）。名字看着简单，真跑起来差别巨大。</p>
        <h2>map-reduce：快是真的快，丢也是真的丢</h2>
        <p>map-reduce 的思路是每个 chunk 独立总结，再把所有小摘要拼起来做一次 reduce。我把 180 份日报按人按周切成 180 个块，并发 8 路调用（再高就触发 429），每块压成 120 字，耗时约 48 秒。但 reduce 那一步出了问题：180 条摘要拼起来约 2.16 万字，一次塞给 8k 上下文的小模型直接报 <code>context length exceeded</code>；换成 32k 模型后虽然不报错，输出却严重「平均化」——那次持续三天的量产异常（原本在 11 份日报里反复提到）只换来一句「生产略有波动」。</p>
        <pre><code>def map_reduce(docs, llm, map_prompt, reduce_prompt):
    # 1) map：每块独立压缩，并发受下游限流约束
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=8) as pool:
        summaries = list(pool.map(
            lambda d: llm(map_prompt + d, max_tokens=300), docs))

    # 2) reduce：小摘要太多时，分批再归约，别一次塞满
    while sum(len(s) for s in summaries) &gt; 12000:
        summaries = [llm(reduce_prompt + "\\n".join(batch))
                     for batch in chunks(summaries, 12)]
    return llm(reduce_prompt + "\\n".join(summaries))</code></pre>
        <p>「分批再归约」这个 while 循环是我第二天才加的。第一版直接一次 reduce，才有了上面那个 429 和平均化。</p>
        <h2>refine：质量好一点，但 9 分钟谁受得了</h2>
        <p>refine 是拿上一轮的摘要当上下文，和下一个 chunk 一起再改一版。好处是后面的块能「记得」前面的结论，不会像 map-reduce 那样各说各话。代价是彻底串行：180 步一步不能少，而且每步的输入是「累计摘要 + 新块」，摘要越滚越长。我实测单步耗时从第一步的 1.4 秒涨到最后一步的 6.8 秒，整轮跑了 9 分 12 秒，token 消耗 4.7 万，是 map-reduce 的 2.6 倍。对用户来说，点一下「生成」等九分钟，等于这个功能不存在。</p>
        <h2>折中方案：先按周归约，再汇总成月</h2>
        <p>最后我用了层级结构，本质是带业务语义的 map-reduce：先按周把 45 份日报归约成 4 份周摘要，再把 4 份周摘要合并成月度报告。关键在于<strong>归约的分组要顺着业务结构切</strong>，不能随机分块——同一周的日报本来就在讲同一批项目，放一起归约时模型看到的是连续叙事，跨周的重要事件（比如那次量产异常）反而会在第二次归约时因为被多周提及而自动凸显。</p>
        <pre><code>def hierarchical_monthly(daily_reports, llm):
    by_week = group_by_iso_week(daily_reports)   # 4 周，每周 ~45 份
    weekly = []
    for week, reports in by_week.items():
        weekly.append({
            "week": week,
            "digest": reduce_with_focus(llm, reports,
                      focus="只保留：项目进展、异常事件、待决策事项")
        })
    # 第二层：4 份周摘要 -> 1 份月报，保留周次标记
    return llm(MONTHLY_PROMPT + "\\n".join(
        w["week"] + ": " + w["digest"] for w in weekly))</code></pre>
        <p>其中 <code>reduce_with_focus</code> 的 focus 提示是另一个收获：与其让模型「总结全部」，不如明确告诉它只留哪三类信息。加上这句后，「有序推进」这类套话基本消失，异常事件的保留率从 3/8 提到 8/8（我用 8 个已知关键事件做的核对表）。总耗时 63 秒，比 refine 快了近 9 倍，token 降到 2.1 万。</p>
        <h2>踩过的坑</h2>
        <p>坑一：表格被切碎。日报里有工时表格，按字符数切块会把行列拆到两个块，汇总出来的数字对不上。改成按「日报」这个天然边界切（一份日报就是一个 map 单元），问题消失。坑二：map 阶段的 <code>max_tokens</code> 设太小（我一开始给 150），摘要被硬截断，后半句的结论丢了，提到 300 后虽然浪费一点但信息完整。坑三：reduce prompt 里没写「保留数字」，模型把「良率 92.3%」改成了「良率较高」——摘要里所有精确数字都被模糊化。后来我在 prompt 里加了一条硬规则：<strong>出现的数字原样保留，不改写、不省略</strong>。</p>
        <h2>结论</h2>
        <p>没有最好的摘要策略，只有匹配文档结构的策略。<strong>map-reduce 胜在快，refine 胜在连贯，层级归约胜在你把业务结构注进了切分方式</strong>。对我这个场景——文档本来就按人、按天、按周组织——顺着这个结构做层级归约，既拿到接近 refine 的连贯性，又保住 map-reduce 的速度。现在我的默认选择是：先看文档有没有天然的层级，有就用层级归约；没有再退回 map-reduce；refine 只留给那些必须逐字精读的极短文档集。</p>
      `
    },
    {
      slug: "finetune-or-fewshot",
      category: "技术分享",
      tags: ["AI", "微调", "学习笔记"],
      date: "2026-11-24",
      title: "为了抽工艺参数我差点微调 7B：8 个 few-shot 样本把完整率从 71% 拉到 92%",
      excerpt: "字段漏抽被我误判成「模型不懂工艺黑话」，直到对照实验显示 few-shot 只差微调 2 个百分点，却省下 10 小时标注。问题卡在输出粒度，不在知识。",
      reading: 10,
      content: `
        <p>NPI 系统里有个功能：读工艺卡文本，抽出工序、关键参数和风险点，存进结构化字段。上线后字段完整率一直在 71% 左右徘徊——十份工艺卡有三份会漏掉关键参数。我盯着那些漏抽的样本看了半天，得出一个很专业的结论：通用模型不懂我们的工艺黑话，得微调。我甚至已经列好了 200 条标注计划、准备租 GPU。幸好动手前先做了一次对照实验，最后没微调，用 8 个样例把完整率提到了 92%。这两天的「差点踩坑」值得记下来。</p>
        <h2>我先算了一笔账</h2>
        <p>微调的账不能只算 GPU 钱。标注 200 条工艺卡，每条人工读加填字段约 3 分钟，是 10 小时；LoRA 微调一个 7B 模型，单卡 A10 跑 3 个 epoch 约 2 小时，机器成本约 ¥12；上线后还要维护模型版本、做评测回归、处理领域漂移。<strong>真正贵的是标注和长期维护，不是训练。</strong>而我们要解决的问题只是漏字段——这是指令遵循问题，不是知识缺失问题。这两个问题的解法根本不一样。</p>
        <h2>对照实验：四组，结果出乎意料</h2>
        <p>我拿 50 份有人工标注的工艺卡做评测，四组跑同一批数据：① 裸 prompt（「抽出工序、参数、风险」）字段完整率 71%；② 加 JSON Schema 约束到 80%；③ 加 8 个 few-shot 样例到 92%；④ LoRA 微调 7B 到 94%。第三组和第四组只差 2 个百分点，但第三组花了我 40 分钟挑样例，第四组花了 10 小时标注。</p>
        <pre><code># few-shot 样例库：按零件类型分组，检索时动态挑选
FEWSHOTS = {
    "钣金": [
        {"input": "...", "output": {"process": "...", "key_params": [], "risks": []}},
        # ... 共 3 个
    ],
    "注塑": [ ... ],
    "机加": [ ... ],
}

def build_messages(part_type, card_text):
    shots = FEWSHOTS[part_type][:3]       # 同类 3 个即可，多了反而稀释
    msgs = [{"role": "system", "content": SYSTEM + SCHEMA_HINT}]
    for s in shots:
        msgs += [{"role": "user", "content": s["input"]},
                 {"role": "assistant", "content": json.dumps(s["output"], ensure_ascii=False)}]
    msgs.append({"role": "user", "content": card_text})
    return msgs</code></pre>
        <h2>为什么 few-shot 能补上这 21 个百分点</h2>
        <p>我逐条看了裸 prompt 漏抽的样本，发现模型不是不认识参数，而是不知道<strong>粒度</strong>——「扭矩 45±5 N·m」它只抽「扭矩」，「首件检验 3 件」它整个丢掉。few-shot 样例真正教给模型的是什么叫一个参数：连数值、公差、单位一起保留，检验类步骤也算关键参数。这种隐性规则用文字解释很啰嗦，三个例子一次说清。这也是我认为微调不划算的深层原因：我们要迁移的不是领域知识，是输出粒度偏好。</p>
        <h2>踩过的坑</h2>
        <p>坑一：样例里出现真实零件号，模型照抄。第一版样例我直接从生产数据里摘，带着 <code>X374X</code> 这样的真实编号，结果有的输出把样例里的编号写进了新工单，改成全部脱敏（<code>PART-A</code> 之类）后才干净。坑二：样例顺序有偏差。我发现把「钣金」样例放在最前，模型对注塑卡也倾向于输出钣金的参数格式，解决办法是按零件类型动态选样例、每次固定 3 个同类样例。坑三：样例太多反而变差。我试过塞 12 个样例，完整率从 92% 掉到 86%——示例把上下文吃掉了，真正的工艺卡被挤到后面。三个样例是甜点，再多就是噪声。</p>
        <h2>什么时候我会真的去微调</h2>
        <p>这次没微调，不代表微调没用。我给自己定了三条触发线：<strong>一是任务依赖大量专属知识</strong>，few-shot 塞不下，比如要把整套企业标准内化；<strong>二是调用量极大且延迟敏感</strong>，小模型微调后本地部署的单次成本是大模型调用的三十分之一，量起来能回本——按我们的量算每天 200 次调用，微调用三年都回不了本；<strong>三是输出风格高度固定</strong>，few-shot 压不住。三条都不满足，就老老实实写 prompt。</p>
        <h2>结论</h2>
        <p>把这次的结论写成一句话：<strong>先穷尽 prompt、schema 和 few-shot，再考虑微调</strong>。微调解决的是「模型不知道」，而更多时候模型是「知道但没按你要的粒度输出」。那 2 个百分点的差距不值得 10 小时标注——但如果哪天日调用量涨两个数量级，或者要把整套国标内化进模型，我会毫不犹豫地回去做微调。<strong>取舍不是「微调高级、prompt 低级」，而是看你的问题到底卡在知识还是卡在表达。</strong></p>
      `
    },
    {
      slug: "token-billing-dashboard",
      category: "技术分享",
      tags: ["AI", "成本核算", "学习笔记"],
      date: "2026-11-23",
      title: "一个月 1200 块的 AI 账单我全靠猜：装了 token 计费看板，当月降了 38%",
      excerpt: "AI 调用从每月 80 块涨到 1200 块，我却拆不出钱烧在哪个功能上。用官方 tokenizer 精确计数、输入输出分开计价后，才发现 60% 的成本来自一个我早忘了的实验功能。",
      reading: 9,
      content: `
        <p>工作日报系统上线三个月后，老板问我一个问题：「这个月 AI 花了 1200 块，哪个功能烧的？」我答不上来。我只知道调用了大模型 API，账单从最初的 80 块涨到 1200 块，但拆不开——是按部门分的？是摘要功能还是问答功能？有没有哪次死循环把 token 烧光了？那次之后我给系统装了一套 token 计费看板，第一次把「花了多少钱」变成按功能、按部门、按用户可查的数字，当月账单降了 38%。</p>
        <h2>先纠正一个错误：token 不是「字数除以四」</h2>
        <p>我最早的成本估算函数是 <code>len(text)/4</code>，这在英文上大致成立，在中文上错得离谱。我用 tiktoken 对比了 500 条真实工艺卡文本：<code>cl100k_base</code> 编码下，一个中文字符平均约 1.5 个 token，有些生僻的零件号甚至一个字三个 token。按除以四估算，我把实际用量低估了 60%——难怪账单总是比我算的高。后来我改成用官方 tokenizer 在发送前精确计数：</p>
        <pre><code>import tiktoken

enc = tiktoken.get_encoding("cl100k_base")

def count_tokens(text: str) -&gt; int:
    return len(enc.encode(text, disallowed_special=()))

# 输出 token 单价通常是输入的 3~4 倍，必须分开记
PRICE_IN  = 0.0008   # 元 / 千 token（示例档位）
PRICE_OUT = 0.002

def cost(prompt: str, completion: str) -&gt; float:
    tin = count_tokens(prompt)
    tout = count_tokens(completion)
    return tin / 1000 * PRICE_IN + tout / 1000 * PRICE_OUT</code></pre>
        <h2>输入和输出不等价，别只看总 token</h2>
        <p>第二个认知纠正是输入输出价格不对称。我们的摘要功能一次输入 3000 token 工艺卡、输出 300 token 摘要，看起来输出只占 9%，但输出单价是输入的 2.5 倍，实际成本占比接近 43%。早期我按总 token 均摊成本，得出的结论是「摘要很便宜」，完全误导了优化方向——真正该压的是输出端的啰嗦提示，而不是输入端的检索长度。</p>
        <h2>把成本打到业务维度上</h2>
        <p>精确计数只是基础，关键是给每次调用打上业务标签。我在调用入口统一封装，强制传 <code>dept</code>、<code>feature</code>、<code>user_id</code> 三个字段，随 trace 一起写入 SQLite 的 <code>token_log</code> 表。这样月底那句「哪个功能烧的」就变成一条 group by 查询。看板出来后发现：60% 的成本来自一个我早忘了的「全库问答」实验功能，它每次把 20 个文件全塞进上下文。砍掉之后当月账单直接降了 38%。</p>
        <h2>踩过的坑</h2>
        <p>坑一：流式输出的 token 数拿不到。SDK 流式模式下 <code>usage</code> 字段只在最后一个 chunk 里返回，我一开始每个 chunk 都去读 <code>usage</code>，前面全是 <code>null</code>，把计数全记成了 0。正确做法是累积 chunk 到最后一块，从 final chunk 里取 usage。坑二：缓存命中重复计费。语义缓存命中时根本没调模型，但我的日志在调用前就记了账，导致缓存命中也被算钱。改成「只在真实收到 API 响应后记账」才对。坑三：失败的重试请求也要算钱——有些错误是模型已经生成了一半才断连，token 照烧，不能因为请求失败就不记。</p>
        <h2>结论</h2>
        <p>这套看板给我的最大收获不是省钱，而是建立起「AI 调用是有单位成本的工程资源」这个直觉。<strong>token 计数要用官方 tokenizer，输入输出分开计价，成本必须能归因到业务维度</strong>——做不到这三点，你就是在用信仰管钱。现在每次新功能上线，我都会先看它的单次调用成本，再决定要不要上。省下来的 38% 是结果，真正值钱的是「我知道钱去哪了」。</p>
      `
    },
    {
      slug: "model-router-ratelimit",
      category: "技术分享",
      tags: ["AI", "多模型路由", "实践"],
      date: "2026-11-23",
      title: "主模型半夜返回 429，我的 AI 摘要全线崩了：加了模型路由 + 退避后可用性到 99.7%",
      excerpt: "我们只接了一家模型厂商，它一限流整个摘要功能就瘫。按任务难度分级路由、主备切换、指数退避加 jitter——三个月把可用性从 98% 拉到 99.7%，也踩了一串坑。",
      reading: 10,
      content: `
        <p>有天凌晨两点，NPI 系统的工艺卡摘要全线报 <code>429 Too Many Requests</code>。我们只接了一家模型厂商，它那边一限流，整个摘要功能就瘫了，而工艺员第二天一早要量产评审。那次事故之后我做了两件事：按任务难度分级路由到不同模型，以及给调用加上主备切换和指数退避。改完跑了三个月，可用性从大概 98% 提到 99.7%，也踩了一串坑。</p>
        <h2>不是所有任务都配用大模型</h2>
        <p>我先统计了两个月的调用：60% 的请求其实是简单任务——判断一封邮件是否紧急、给文件打标签、抽取一个零件号。这些用一个小模型就能做，速度和成本都只有大模型的零头。于是我把请求分三级：<code>light</code>（分类/抽取）走便宜小模型，<code>standard</code>（摘要/问答）走主力模型，<code>heavy</code>（复杂推理）才上最强模型。分级之后整体成本降了一半，简单任务的延迟从 800ms 降到 200ms。</p>
        <pre><code>import time, random

def call_with_fallback(task, tier):
    candidates = ROUTE[tier]          # 按优先级排列的模型列表
    last_err = None
    for i, model in enumerate(candidates):
        try:
            return client.chat(model=model, **task)
        except RateLimitError as e:
            last_err = e
            if i == len(candidates) - 1:
                break
            # 指数退避 + jitter，避免惊群
            time.sleep(min(2 ** i, 8) + random.uniform(0, 0.5))
    raise last_err</code></pre>
        <h2>坑一：没有 jitter 的退避造成惊群</h2>
        <p>第一版退避是纯 <code>2 ** i</code>，没加随机抖动。结果整点时所有实例同时被限流、同时睡 1 秒、同时重试，又同时被打回来——我们自己做了一个「分布式同步攻击」。加上 <code>random.uniform(0, 0.5)</code> 的 jitter 之后，重试请求被打散，恢复速度快了好几倍。这是分布式系统里很经典的坑，我第一次在自己代码里亲眼见到。</p>
        <h2>坑二：降级了却不告诉用户</h2>
        <p>主模型挂了自动切到备用模型，看起来很美好，但备用模型能力弱一档，输出质量悄悄下降。有次用户拿着摘要去做评审，事后发现备用模型漏了关键参数。现在的做法是：每次响应都带上实际使用的 <code>model</code> 和 <code>degraded</code> 标志，前端在降级时用一个小角标提示「当前为备用模型」，让用户自己判断要不要信。降级不是把问题藏起来，是把选择权交还给用户。</p>
        <h2>坑三：把 400 当成 429 去重试</h2>
        <p>有次参数写错，模型一直返回 400，我的代码把它归类为可重试错误，退避重试了四次，次次都返回 400——白烧了四次请求的钱和时间。后来我把错误分成三类：<code>429/503</code> 这类瞬时错误才重试，<code>400/401</code> 这类客户端错误直接抛，<code>5xx</code> 里的服务端错误有限重试。重试策略必须按错误码分类，一刀切只会放大问题。</p>
        <h2>结论</h2>
        <p>多模型路由的本质是承认「单一依赖必然失败」。<strong>分级路由省钱降延迟，主备切换扛住单点故障，而退避、jitter、错误分类这些细节才决定它在真实故障里到底靠不靠谱</strong>。三个月稳定运行后我最大的体会是：容灾代码平时看不出价值，但它值的就是那一次凌晨两点的 429。现在每次设计 AI 调用，我都会先问一句「这家挂了怎么办」。</p>
      `
    },
    {
      slug: "rerank-latency-tradeoff",
      category: "技术分享",
      tags: ["AI", "检索", "学习笔记"],
      date: "2026-11-23",
      title: "加了 rerank 后 MRR 从 0.51 涨到 0.78，延迟也涨到 620ms：这买卖怎么算",
      excerpt: "重排让「第一条就是想要的」从 51% 提到 78%，代价是 P95 延迟翻了三倍多。我一度想省掉召回直接让 reranker 干活，结果准确率反而掉了。",
      reading: 9,
      content: `
        <p>file-manager 的搜索框一直有个说不清的毛病：用户输入「2026 预算 汇总」，正确的那份 Excel 明明在库里，但排在第七条。点开前三条都是名字沾边的旧文件。召回阶段它确实被找出来了——问题不在「找没找到」，而在「排得对不对」。这就是 rerank 该上场的地方，也是我第一次真切感受到「召回」和「排序」是两个完全不同的活儿。</p>
        <h2>先确认病灶：召回没问题，排序有问题</h2>
        <p>我用 40 题的评测集量了一遍：recall@50 是 96%，意思是 50 条候选里几乎总有正确文件；但 recall@5 只有 62%，MRR 0.51。三个数字摆在一起，结论很清楚——向量检索把相关文档捞上来了，只是没把它放到前面。原因是 embedding 把整段文本压成一个向量，长文档里真正关键的那句「2026 年度预算汇总表」被稀释了，而文件名里带「预算」两个字的旧文件反而更像。</p>
        <h2>接一层重排：召回 50，重排 12</h2>
        <p>做法很标准：向量召回 50 条，把这 50 条原文（不是向量）连同 query 一起送进 reranker，让它逐条打分，取前 12 条交给下游。reranker 是 cross-encoder，query 和文档拼在一起进模型，能看到「预算」和「汇总」在文档里到底出现在哪个位置、什么上下文——这是双塔 embedding 结构上做不到的。</p>
        <pre><code>import requests

def rerank(query, docs, top_n=12):
    resp = requests.post(
        "https://api.example.com/v1/rerank",
        headers={"Authorization": "Bearer " + API_KEY},
        json={
            "model": "bge-reranker-v2-m3",
            "query": query,
            "documents": [d["text"] for d in docs],
            "top_n": top_n,
        },
        timeout=1.5,          # 必须设，见下面的坑
    )
    resp.raise_for_status()
    data = resp.json()["results"]      # [{index, relevance_score}, ...]
    return [(docs[r["index"]], r["relevance_score"]) for r in data]</code></pre>
        <h2>数字：排序变好了，延迟也变贵了</h2>
        <p>同一套 40 题跑下来：recall@5 从 62% 升到 79%，MRR 从 0.51 升到 0.78，最直观的用户感受是「第一条就对」的比例从一半出头涨到接近八成。代价是延迟：只走向量检索时 P95 是 180ms，加上 rerank 变成 620ms，翻了 3.4 倍。50 条候选送进 cross-encoder，计算量是按「条数 × 长度」线性涨的，这一步没有便宜的办法。</p>
        <h2>坑一：我想省掉召回，让 reranker 直接干活</h2>
        <p>第一个念头很自然：既然 reranker 排得准，那干脆别向量召回了，把库里文件全丢给它排。试了一次就被打回——文档上千条，一次请求直接超时，而且 reranker 的分数只在「给定这批候选」内部有相对意义，它不做召回，只做排序。更阴险的是第二个错误：我为了省延迟，只把向量召回的 top5 送进 rerank。结果 MRR 反而掉到 0.49——因为候选池太小，正确文件本来排第 7，压根没进 rerank 的输入。<strong>rerank 只能在召回给的池子里挑，池子不够大，它连翻身的机会都没有。</strong>我的经验值是：召回 40~60 条，重排取 10~15 条。</p>
        <h2>坑二：512 token 截断，把关键段落切掉了</h2>
        <p>上线后有一类文档始终排不准——都是超过 3000 字的长文档。查了半天发现 reranker 的输入上限是 512 token，超了直接截断，被截掉的正好是后半段的正文。我的修法是「按段落切块送排」：一篇长文档拆成 3 个块分别打分，取最高分作为该文档的分数，同时把命中块的位置记下来，便于前端高亮。这一改，长文档那 9 道题的 MRR 从 0.41 提到 0.72。</p>
        <h2>坑三：超时没设，一个慢请求拖死整个搜索</h2>
        <p>rerank 是外部调用，我第一版忘了设 timeout。某次网关抖动，单次请求卡了 8 秒，用户的搜索框就一直转圈。<strong>重排必须当成「可能失败的可选增强」，而不是主链路。</strong>现在的策略是 1.5 秒超时，超时或报错就直接用向量检索的原始顺序返回，页面上不做任何提示——用户拿到的是「稍差一点但很快」的结果，而不是一个错误页。实测这条降级路径的触发率约 0.7%，但它是搜索框可用性的保险。</p>
        <h2>结论</h2>
        <p>这笔买卖到底值不值，取决于你的场景能不能吃掉 400ms。内部文件管理这种「一次搜索看十秒」的场景，我认为值：MRR 从 0.51 到 0.78 带来的效率提升，远大于多等半秒的烦躁。但如果是对接 C 端搜索框、要求 200ms 内出结果，我会改用更小的 reranker 或者只对前 20 条重排。<strong>rerank 不是「更准的检索」，它是用延迟换排序质量的一道明码标价的交易，先想清楚你的延迟预算，再决定买多少。</strong></p>
      `
    },
    {
      slug: "prompt-version-registry",
      category: "技术分享",
      tags: ["AI", "Prompt", "实践"],
      date: "2026-11-23",
      title: "把 Prompt 从代码里搬出来后，我第一次能回答「上周那批摘要到底是谁生成的」",
      excerpt: "Prompt 只是三行字符串常量时，改一个字全站输出都变，出了事查不到是谁改的、改的哪版。搬进带版本号的注册表后，回滚只需要改一个数字。",
      reading: 8,
      content: `
        <p>NPI 系统里有个功能：读工艺卡文本，生成结构化的工序摘要，给项目概览页用。上线两个月相安无事，直到某天有人问「为什么这周的摘要都变得特别短，关键参数都没了」。我去翻代码，发现三天前我自己为了「让输出更简洁」，在 prompt 末尾加了一句「请简洁一点」。改的时候觉得无所谓，出问题时才发现：这个 prompt 是硬编码在 Python 里的一个三行字符串，没有版本号、没有变更记录、也没法只对一部分请求回滚。那次之后我把它搬进了版本注册表。</p>
        <h2>事故现场：一句「请简洁一点」，200 份摘要全变样</h2>
        <p>那句「请简洁一点」的杀伤力超出预期。模型把「简洁」理解成「删掉所有列举项」，结果 <code>key_params</code> 字段从平均 4.2 项变成 0.8 项，<code>risks</code> 有一半直接返回空数组。更尴尬的是排查过程：我知道输出变了，但不知道从哪天开始变、影响了多少条、改之前长什么样——因为旧 prompt 已经被覆盖，只在 git 里留了一个 diff，而生产环境的调用参数（模型、temperature）压根没记录。</p>
        <h2>拆出来：一个 prompt 一个文件，版本号写在文件名里</h2>
        <p>我把所有 prompt 挪到 <code>prompts/</code> 目录，命名规则是 <code>{id}.v{n}.md</code>，文件头用 front-matter 记元信息，正文是模板。这样「当前用哪版」变成一个显式的配置项，而不是散落在代码里的字符串。</p>
        <pre><code># prompts/summary_card.v3.md
---
id: summary_card
version: 3
model: qwen-plus
temperature: 0.2
updated: 2026-11-21
note: 补回 key_params 列举要求，禁止模型自行省略
---
你是工艺工程师助手。请阅读下面的工艺卡文本，输出 JSON：
{"process": "...", "key_params": ["..."], "risks": ["..."]}

要求：key_params 至少列出 3 项，若原文没有明确参数则填 ["未标注"]，
不允许返回空数组。只输出 JSON，不要任何解释。

# registry.py
import hashlib, yaml

def load(prompt_id, version):
    path = "prompts/" + prompt_id + ".v" + str(version) + ".md"
    raw = open(path, encoding="utf-8").read()
    head, body = raw.split("---", 2)[1:]
    meta = yaml.safe_load(head)
    meta["sha8"] = hashlib.sha256(body.encode()).hexdigest()[:8]
    meta["body"] = body.strip()
    return meta</code></pre>
        <h2>三件事必须落到库里：prompt 版本、模型、参数</h2>
        <p>光有文件不够，关键是调用时把「这次用了什么」写进业务库。我在 <code>audit_log</code> 里加了三个字段：<code>prompt_id</code>、<code>prompt_version</code>、<code>prompt_sha8</code>，再带上 <code>model</code> 和 <code>temperature</code>。这一步做起来只有十几行代码，但它让「上周那批摘要谁生成的」从不可回答变成了一个 SQL 查询。我甚至不用查 git——直接按 <code>sha8</code> 分组，就能看出哪一批输出是同一次生成逻辑的产物。</p>
        <h2>坑一：缓存 key 里没带版本号，回滚后命中的还是坏结果</h2>
        <p>发现摘要变短后我立刻把版本从 v3 回滚到 v2，重启服务，重新生成——结果输出还是短的。原因是我之前给摘要做了结果缓存，key 是「文件哈希 + 模型名」，没有 prompt 版本。于是所有请求都精准命中了三天前缓存下来的坏结果。<strong>Prompt 版本必须进缓存 key，它是生成逻辑的一部分，跟模型名同级。</strong>改成 <code>hash(file) + model + prompt_sha8</code> 之后，回滚立刻生效，旧缓存自然失效，不需要手动清。</p>
        <h2>坑二：灰度 10% 看不出差异，因为没有对照组</h2>
        <p>后来我想做灰度：v4 只放 10% 的流量，稳定了再全量。第一轮跑了一周，我觉得「看起来没什么区别」，准备全量。回头一算才发现我根本没设对照组——那 10% 的请求量只有 40 条左右，而摘要长度的自然波动就有 ±30%，40 条样本的均值差异完全淹没在噪声里。真正让我判断出差异的，是按 <code>prompt_version</code> 分组比对同一批文件：拿 30 份文件分别用 v3 和 v4 各跑一次，逐字段对比，才看出 v4 在 <code>risks</code> 上更容易漏项。灰度不是发出去看天，是要有能算出差别的样本量。</p>
        <h2>坑三：模板变量漂移，模型自己把缺失的字段编了出来</h2>
        <p>注册表化之后模板里开始有占位变量，比如 <code>{part_no}</code>、<code>{process_text}</code>。有次上游传了空字符串，模板变成「零件号：，工艺内容：xxx」，模型没有报错，而是自己补了一个看起来合理的零件号。<strong>变量缺失必须在渲染前拦截，不能指望模型发现。</strong>我在 <code>render()</code> 里加了必填校验，缺任何一个直接抛异常并记录到日志，宁可这条摘要生成失败，也不要一条编造了零件号的摘要流到概览页上。</p>
        <h2>结论</h2>
        <p>现在我的习惯是：任何要进生产的 prompt，第一件事不是调措辞，而是给它一个版本号和一条记录。听起来像流程负担，实际上它把三类问题一次解决了——出事能定位到具体版本、回滚是一个数字的事、效果对比有分组依据。<strong>Prompt 长得像代码里的字符串，但它的生命周期更像配置：会被改、会被回滚、需要灰度、必须留痕。当成字符串管理，就只能靠记忆和运气。</strong></p>
      `
    },
    {
      slug: "eval-set-recall",
      category: "技术分享",
      tags: ["AI", "评测", "学习笔记"],
      date: "2026-11-20",
      title: "我给 AI 检索建了套 60 题评测集，才发现「优化见效」全是自我感觉",
      excerpt: "改完检索策略我兴致勃勃宣布召回率从 72% 涨到 89%，被一句「你怎么测的」问住了。没有固定评测集，你连自己有没有进步都不知道。",
      reading: 10,
      content: `
        <p>上周我在 file-manager 的智能文件问答里改了一版检索策略，跑完评测我跟同事说「召回率从 72% 提到 89%」。他问了一句「你怎么测的」，我愣住了——我确实只有一组随手挑的 20 个问题，而且答案是我自己让模型生成的。那一刻我意识到，我过去说的很多「优化见效」，可能只是自我感觉。于是我花了三天，认真建了一套评测集。</p>
        <h2>第一版评测集：我给自己挖的坑</h2>
        <p>最开始我的「评测」特别随意：想到几个问题就手动问一问，觉得答得不错就算通过。这种方式有三个致命问题：样本太少（20 题，一题就占 5%，改一个字都可能让数字跳好几个点）、全是我脑子里记得的答案（天然偏向当前实现）、而且没有标准答案，全靠我肉眼判断。更要命的是，我一度让模型自己生成「标准答案」——用当前系统跑一遍，把输出存下来当 gold。这等于让学生出题自己考自己，怎么改都是高分。</p>
        <h2>评测集怎么来：真实 query 优先，合成只做补充</h2>
        <p>我定了三条规矩。第一，优先从真实日志里挖 query：file-manager 上线半年积累的搜索框输入，脱敏后挑出 60 条，按意图分层——文件名查找 20 条、内容检索 20 条、跨目录统计 20 条。第二，标准答案必须人工标注，且标注时看不到当前系统的输出（避免被带偏）。第三，train/test 分离：40 题用来调参，20 题全程封存，只在最终验收时打开一次。<strong>评测集一旦参与调参就被污染了，再拿来证明效果等于既当裁判又当运动员。</strong></p>
        <h2>指标不只看准确率：我加了 recall@5 和 MRR</h2>
        <p>文件检索是「相关文件有没有被召回到前 5」的问题，用整体准确率衡量太粗糙。我改用两个信息检索指标：recall@5（前 5 条里命中正确文件的比例）和 MRR（正确文件排名倒数的均值，衡量排序质量）。</p>
        <pre><code>import json

def evaluate(results_by_query, gold_by_query, ks=(1, 5)):
    """results: query -> [file_id, ...]；gold: query -> set(file_id)"""
    out = {"recall": {}, "mrr": 0.0}
    n = len(gold_by_query)
    for k in ks:
        hit = 0
        for q, gold in gold_by_query.items():
            topk = set(results_by_query[q][:k])
            if topk &amp; gold:
                hit += 1
        out["recall"]["@" + str(k)] = round(hit / n, 3)
    rr = 0.0
    for q, gold in gold_by_query.items():
        for rank, fid in enumerate(results_by_query[q], start=1):
            if fid in gold:
                rr += 1.0 / rank
                break
    out["mrr"] = round(rr / n, 3)
    return out

gold = json.load(open("gold.json"))
pred = json.load(open("pred_v3.json"))
print(evaluate(pred, gold))</code></pre>
        <h2>数字的真相：三次「优化」有两次是波动</h2>
        <p>有了固定评测集，我把过去三个所谓「优化版本」重新跑了一遍，结果很打脸：v1 到 v2 的 recall@5 从 72% 到 74%，在 40 题上只是 ±1 题的波动，根本不算提升；v2 到 v3 从 74% 到 81%，这次是真涨——原因是把文件类型和路径一起做了混合检索。之前我凭肉眼觉得「v1→v2 明显好了」，其实是确认偏误。<strong>没有固定评测集，你连自己有没有进步都不知道。</strong></p>
        <h2>踩坑：过拟合评测集与只测 happy path</h2>
        <p>两个坑值得记。一是过拟合：我盯着 train 40 题反复调，把参数调到 95%，一开 test 20 题就掉到 83%——典型的过拟合，所以我给自己立规矩，test 集一个月只开一次。二是评测集只有「正常问题」，漏了边界：空查询、只有两个字的查询、包含特殊字符的文件名。补了 8 条 bad case 后才发现，系统对空查询会返回随机文件——这种问题在 happy path 评测里永远发现不了。</p>
        <h2>结论</h2>
        <p>现在每次改检索逻辑，我都先跑一遍 40 题的 train 集看有没有回退，验收时才开 test 集。<strong>评测集不是一次性的作业，而是跟着系统一起长大的资产：它把「我觉得」变成「数字说」，还顺便给每次改动装了刹车。</strong>这件事最大的收获其实不是那个 89%，而是我终于能诚实地区分「真的变好了」和「我以为变好了」。</p>
      `
    },
    {
      slug: "parallel-tool-calls",
      category: "技术分享",
      tags: ["AI", "Agent", "实践"],
      date: "2026-11-20",
      title: "让模型一次调 4 个工具：我把周报生成从 11 秒压到 3 秒，也踩了并发的坑",
      excerpt: "四个查询互相没依赖，为什么要一个等一个？改成并发后确实快了 3 倍多，但限流、竞态、部分失败三个坑，比串行慢更让人头疼。",
      reading: 9,
      content: `
        <p>工作日报系统有个功能：点「生成周报」，助手要依次查四个数据源——日报库、项目进度、考勤、待办清单，然后汇总成一份周报。四个查询串行跑，每个 2~3 秒，用户要盯着转圈圈等 11 秒。我盯着那段 for 循环想：这四个查询互相没有依赖，为什么要一个等一个？改成并发之后确实压到了 3 秒，但并发带来的坑，比串行慢更让人头疼。</p>
        <h2>从串行到并发：让模型一次返回多个工具调用</h2>
        <p>关键一步是让模型在一次回复里返回多个 tool_call。以前我一次只让它调一个工具，拿结果再问下一轮，天然串行。现在我在工具定义里加上「如果需要多项数据，请一次性调用所有相关工具」，模型就会在一个 assistant 消息里给出 4 个 function call，每个带自己的 arguments。</p>
        <pre><code>resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=messages,
    tools=TOOLS,
    tool_choice="auto"     # 关键：允许一次返回多个
)
calls = resp.choices[0].message.tool_calls
print(len(calls))          # 常见是 3~4 个
# 每个 call: {id, function: {name, arguments}}</code></pre>
        <h2>并发执行：线程池 + 信号量限流</h2>
        <p>拿到 4 个调用后，我用线程池并发执行，同时用信号量把并发数压到 3——因为下游 file-manager 的查询接口有连接数限制，放开了打会直接被拒。这里踩了第一个坑：我一开始把并发设成 4（和工具数一样），下游接口返回了一串 <code>429 Too Many Requests</code>，而模型侧完全正常——限流发生在我自己的业务接口，不在大模型网关。</p>
        <pre><code>from concurrent.futures import ThreadPoolExecutor, as_completed
import threading

sem = threading.Semaphore(3)          # 下游接口最大并发

def run_call(call):
    with sem:
        return call.id, safe_execute(call)

results = {}
with ThreadPoolExecutor(max_workers=4) as pool:
    futures = [pool.submit(run_call, c) for c in calls]
    for f in as_completed(futures):
        cid, val = f.result()
        results[cid] = val             # 按 id 收集，不依赖完成顺序</code></pre>
        <h2>坑二：共享上下文的竞态</h2>
        <p>我的第一版把一个共享的 <code>context</code> 字典传给所有线程，每个工具往里塞结果。四个线程同时写，出现了丢键和脏数据——周报里偶尔少一块内容，重跑又正常。这种 bug 最恶心，因为它偶发。<strong>并发执行的第一原则：不要共享可变状态。</strong>改成每个工具返回自己的结果、主线程按 call id 汇总后，这类问题彻底消失。</p>
        <h2>坑三：一个工具失败，整份周报全废</h2>
        <p>并发之后失败处理也变了。串行时某个查询失败，我直接中断重来；并发时四个已经在飞，一个失败不能拖垮其他三个。我改成「部分成功」策略：每个工具内部自带重试和降级——重试 2 次仍失败就返回一个带 <code>degraded: true</code> 标记的占位数据，同时在周报末尾列出「哪些数据源没查到」。这样用户拿到的是一份标注清楚的周报，而不是一个空白页。代价是要处理「部分数据」的展示逻辑，多写了几十行，但比全盘失败友好得多。</p>
        <h2>数字与结论</h2>
        <p>最终效果：四个查询串行 11.2 秒，并发后 3.1 秒（受限于下游接口的 3 并发上限，否则能到 2.8 秒），提速约 3.6 倍。工具调用本身的模型开销几乎没变——省的全是等待时间。<strong>并发工具调用提速的本质，是把「等待 I/O」从串行变成重叠，而不是让模型变聪明。</strong>但它把复杂度转移到了工程侧：限流、竞态、部分失败，一个都不能少。我现在的原则是：无依赖的查询才并发，并发数看下游最薄弱的环节，共享状态一律不碰，失败按部分成功兜底。</p>
      `
    },
    {
      slug: "grounded-citation",
      category: "技术分享",
      tags: ["AI", "幻觉抑制", "实践"],
      date: "2026-11-19",
      title: "让 RAG 回答逐句带出处：我把幻觉率从 18% 压到 3%",
      excerpt: "模型答得头头是道，却把 A 机型的扭矩安到了 B 机型上。我要求每个句子必须由程序绑定真实原文、找不到出处就标红，幻觉率从 18% 降到 3%，代价是 12% 的句子没人敢拍板。",
      reading: 10,
      content: `
        <p>上周差点酿成事故：同事在 NPI 系统里问「某零件的拧紧扭矩标准是多少」，助手答得头头是道，还标注「来自工艺规范文档」。他照着写进了工艺卡——那是另一个机型的参数。模型没瞎编，那段数字确实躺在我的知识库里，只是被安错了出处。这次之后，我给 RAG 加了一道「引用溯源」闸门：每个句子必须绑定一段真实原文，找不到出处就宁可说不知道。</p>
        <h2>为什么「来自 XX 文档」这句话不可信</h2>
        <p>我最初的做法是让模型在答案末尾附上来源，比如「以上来自《工艺规范 v3》第 12 页」。听着靠谱，但我抽查了 50 条回答，发现 9 条的出处是模型编的——文档名对、页码却是瞎写的，或者数字来自 A 段却被说成 B 段。<strong>让模型自己报告出处，等于让它给自己的答案盖章，本质上还是幻觉。</strong>溯源必须由程序来判，不能交给生成环节。</p>
        <h2>改成「逐句锚定」，让程序来判出处</h2>
        <p>新流程分两步：先检索候选片段，让模型只依据片段作答、并给每句标上所用片段编号；再由程序把答案拆成句子，逐句和候选片段做自然语言推理（NLI）判断蕴含关系，取最高分作为该句出处。只有分数过阈值的句子才保留出处标记。</p>
        <pre><code>def grounded_answer(question, hits, llm, nli, min_score=0.82):
    lines = []
    for i, (text, doc_id, page) in enumerate(hits):
        lines.append("[" + str(i) + "] " + text)
    ctx = chr(10).join(lines)
    draft = llm("只依据片段回答，逐句标注编号：" + ctx + " 问：" + question)
    cited = []
    for s in split_sentences(draft):
        best = max(hits, key=lambda h: nli.entailment(s, h[0]))
        score, doc_id, page = best[0], best[1], best[2]
        cited.append({"text": s, "source": doc_id if score &gt;= min_score else None,
                      "page": page, "score": round(score, 2)})
    dropped = [c for c in cited if c["source"] is None]
    verdict = "partial" if dropped else "ok"
    return {"answer": cited, "verdict": verdict, "dropped": len(dropped)}</code></pre>
        <h2>阈值 0.82 是怎么试出来的</h2>
        <p>我拿 60 条有标准答案的工艺问题做评测。阈值 0.70 时，出处正确率只有 76%——模型把相似但不同的机型参数也判成了出处。提到 0.82，出处正确率升到 94%，但 12% 的句子因为找不到足够匹配的片段被标成「无出处」。再往上到 0.90，正确率几乎不涨，「无出处」却涨到 21%，答案变得支离破碎。<strong>0.82 是准确率与可用性的平衡点。</strong></p>
        <h2>踩坑：无出处的句子怎么处理</h2>
        <p>第一版我把无出处的句子直接删掉，结果答案经常读不通——被删的恰恰是承上启下的连接句。改成保留句子、但打上「【未找到依据】」标记并在前端高亮，让用户自己判断。另外发现 NLI 模型对数字极不敏感：「扭矩 45N·m」和「扭矩 54N·m」的蕴含分数几乎一样。我补了一条硬规则——答案里的数字必须能在绑定片段里原样找到，否则强制标无出处。就这一条，把数字类幻觉又砍掉一半。</p>
        <h2>结论</h2>
        <p>上线一个月，抽查幻觉率从 18% 降到 3%，代价是约 12% 的句子被标为无出处、需要人工复核。<strong>引用溯源的本质不是让模型更诚实，而是把「这句话有没有依据」从模型的自由裁量，变成程序可验证的判断。</strong>模型负责生成，程序负责举证——分工清楚了，幻觉才压得住。同一套思路也能搬到工作日报系统里自动生成的周报：凡是涉及数字和结论，都得能指回原始记录。</p>
      `
    },
    {
      slug: "llm-tracing",
      category: "技术分享",
      tags: ["AI", "可观测性", "学习笔记"],
      date: "2026-11-19",
      title: "给每一次 AI 调用装上行车记录仪：我用 trace ID 揪出了烧 token 的元凶",
      excerpt: "用户只说「有时很慢」，我根本无从下手——直到给整条链路加了追踪。一个 trace_id 串起检索、模型、重试，我发现 40% 的 token 花在了看不见的重试上。",
      reading: 9,
      content: `
        <p>工作日报系统的用户跟我抱怨：「自动周报有时候要等十几秒，有时候一秒就出来，是不是看心情？」我翻了半天应用日志，只看到几行零散的耗时记录，根本拼不出一次请求里到底发生了什么——检索、三次模型调用、两次重试、一次超时回退，全搅在一起。<strong>没有全链路追踪，性能问题就只能靠猜。</strong>于是我给每次请求装了个「行车记录仪」。</p>
        <h2>为什么普通日志不够用</h2>
        <p>一次 AI 请求不是一次调用，而是一串：检索候选、构造 prompt、模型生成、解析校验、失败重试……传统日志按时间平铺，没有统一 ID 把它们串起来。我试过在每条日志里打印用户 ID，但同一用户并发发来好几个请求，日志依旧是一团乱麻。我需要的是一棵 span 树：每个环节是一个 span，共享同一个 trace_id，记录起止时间、耗时、token、输入输出摘要。</p>
        <h2>用 trace_id 串起整条链</h2>
        <p>我在请求入口生成一个 trace_id，透传到每个环节。用的是最朴素的实现——一个 async 包裹函数，把每步操作包成 span，成功失败都记录，finally 里算耗时。没引入 OpenTelemetry 那么重的东西，几十行就够我用。</p>
        <pre><code>async function traced(name, fn, ctx) {
  const span = { trace_id: ctx.traceId, name,
                 start: Date.now(), attrs: {} };
  try {
    const out = await fn(span);
    span.status = "ok";
    return out;
  } catch (e) {
    span.status = "error";
    span.attrs.error = String(e).slice(0, 200);
    throw e;
  } finally {
    span.ms = Date.now() - span.start;
    ctx.spans.push(span);
  }
}
const answer = await traced("retrieve", () =&gt; retrieve(q), ctx);
const draft  = await traced("llm.call", () =&gt; llm(q, answer), ctx);</code></pre>
        <h2>揪出元凶：40% 的 token 花在重试上</h2>
        <p>追踪跑了一周，把 span 按累计 token 一排序，元凶立刻现形：一次典型的周报生成，主调用只占 60% 的 token，剩下 40% 全在低效重试上——结构化校验失败后，我把整个 prompt（含全部检索上下文）原样重发，一次重试就多烧 3000+ token，而重试率高达 38%，因为校验逻辑对「模型把日期写成字符串」这类小错也直接判失败。</p>
        <p>定位到就好办：重试时只发校验失败字段的修正指令，不重发完整上下文；校验规则放宽，类型小错先做规范化而不是判失败。改完同样一份周报，平均 token 从 8200 降到 5100，p95 耗时从 4.1 秒降到 2.6 秒。<strong>没有追踪，我根本不知道钱烧在了哪一步。</strong></p>
        <h2>踩坑：追踪本身的成本与隐私</h2>
        <p>两个坑。一是追踪不能太贵：一开始我 100% 采样、每个 span 都存完整 prompt 和输出，结果存储涨得比业务数据还快，写追踪本身还引入约 30ms 延迟。改成 10% 采样、出错请求强制保留，span 里只存输入输出的哈希和前 200 字摘要，开销降到 3ms 以内。二是隐私：prompt 里常有员工真实姓名和日报正文，明文落盘是隐患——所有 span 写入前都过一遍脱敏正则，这个不能省。</p>
        <h2>结论</h2>
        <p>现在每次慢请求我都能点开一条 trace，逐段看时间花在哪、token 烧在哪一步、重试了几次。<strong>可观测性不是出事后的救火工具，而是把「我以为」变成「数据说」的习惯。</strong>对 AI 应用尤其重要——模型的不确定性太多，不观测就等于闭眼开车。下一步想把 trace 接到成本看板上，按功能维度统计 token 花费，那是后话。</p>
      `
    },
    {
      slug: "semantic-cache-cost",
      category: "技术分享",
      tags: ["AI", "成本优化", "学习笔记"],
      date: "2026-11-18",
      title: "语义缓存踩坑记：命中率冲到 62%，我差点把「退款」答成「退货」",
      excerpt: "给 AI 问答加语义缓存，延迟从 2.3 秒降到 80 毫秒、成本省了六成。但相似度阈值设错一点，两个完全不同的意图就会被当成同一个问题。",
      reading: 9,
      content: `
        <p>读书笔记助手上线后我发现一个浪费：同一个问题，一天内被问了十几次，每次都老老实实调用模型，慢且烧钱。于是我加了语义缓存——不比对字符串是否完全相同，而是比对问题的向量是否足够接近。上线一周，命中率 62%，p95 延迟从 2.3 秒降到 80 毫秒。但中间踩的几个坑，比省下的钱更值得记。</p>
        <h2>第一版：先用精确缓存探路</h2>
        <p>我最早只做了精确匹配：把用户输入原样做 MD5 当 key。命中率只有 19%，因为用户几乎不会一字不差地重复提问。语义缓存的思路是把问题向量化，在缓存库里找余弦相似度最高的一条，超过阈值就复用答案。</p>
        <pre><code>def cached_answer(q, threshold=0.95):
    qv = embed(q)                      # 和问题库同一个 embedding 模型
    hit = cache.search(qv, top_k=1)
    if hit and hit.score >= threshold:
        metrics.inc("cache_hit")
        return hit.answer
    ans = llm.answer(q)
    cache.add(qv, q, ans, version=PROMPT_VER)
    return ans</code></pre>
        <h2>坑一：阈值 0.85 把「退款」和「退货」合并了</h2>
        <p>我一开始把阈值设成 0.85，命中率漂亮地冲到 78%。直到有用户问「怎么退款」，系统返回了「请寄回商品」——缓存里躺着的是「怎么退货」的答案。这两句话嵌入后相似度 0.88，但业务意图完全相反。我把阈值提到 0.95，命中率回落到 62%，但这类错误消失了。<strong>缓存的代价不是少命中几次，而是答错一次的可信度损失。</strong></p>
        <h2>坑二：缓存 key 没带 prompt 版本号</h2>
        <p>更隐蔽的一次：我改了 prompt 的输出格式，用户却持续拿到旧格式答案。排查半天才发现缓存里存的是上一次 prompt 生成的结果，而 key 只有问题本身。加上版本号后，prompt 一变缓存自动失效——我把这个字段写进 key，而不是等它慢慢过期。</p>
        <h2>坑三：时效性内容根本不该缓存</h2>
        <p>有用户问「今天有多少新文件」，缓存把上午的答案给了下午的人。我给缓存加了一层白名单：只有静态知识类问题（概念解释、操作说明）才进缓存，涉及「今天、最新、当前」的问题直接跳过。规则很土，但比一刀切靠谱。</p>
        <h2>成本账与结论</h2>
        <p>一周内总共 1840 次问答，命中 1141 次，省下约 26 万 token，按当前价格大概 ¥3.9——数字不大，但 p95 延迟从 2300ms 降到 80ms，体感提升比省钱更明显。结论：<strong>语义缓存是延迟优化手段，顺便省钱；阈值宁高勿低，key 一定带版本，时效内容直接放行。</strong>缓存命中的是「答案可复用」这个判断，而判断错了，比不缓存更贵。</p>
      `
    },
    {
      slug: "vision-api-screenshots",
      category: "技术分享",
      tags: ["AI", "多模态", "实践"],
      date: "2026-11-18",
      title: "把 NPI 的报错截图丢给视觉模型：我从 413 错误一路调到了可用",
      excerpt: "以为多模态就是「传张图片问一句」，结果先撞 413 请求体过大，再遇上模型把错误码 NO 读成 N0。截图理解的关键不在模型，在送进去之前怎么处理图。",
      reading: 10,
      content: `
        <p>我在 NPI 系统里排查问题，经常要对着同事发来的报错截图眯着眼找错误码——字小、压缩糊、还要来回放大。于是我想做个小工具：把截图丢给视觉模型，直接让它读出错误码并解释原因。听起来是「传张图 + 问一句」的十分钟活，实际调了两天。</p>
        <h2>第一个坑：413 请求体过大</h2>
        <p>我直接把一张 1920x1080 的截图读成 base64 塞进请求，第一次调用就返回 <code>413 Request Entity Too Large</code>——原图 4.8MB，base64 编码后膨胀约 33%，超过网关 6MB 的限制。先做有损压缩并限制长边到 1568 像素，体积降到 340KB，请求才通。</p>
        <pre><code>from PIL import Image
import io, base64

img = Image.open(path).convert("RGB")
img.thumbnail((1568, 1568))          # 长边限制
buf = io.BytesIO()
img.save(buf, format="JPEG", quality=82, optimize=True)
b64 = base64.b64encode(buf.getvalue()).decode()
# data URL: "data:image/jpeg;base64," + b64</code></pre>
        <h2>第二个坑：detail=low 省 token，但看不清小字</h2>
        <p>视觉 API 的 <code>detail</code> 参数直接影响计费：<code>low</code> 固定约 85 tokens，<code>high</code> 按图块算，1568x1080 的图约 1105 tokens。我为了省钱全用 <code>low</code>，结果模型把错误码 <code>NO_2026</code> 读成了 <code>N0_2026</code>——字母 O 和数字 0 在压缩后的小字里糊成一团。这个错误很致命：按错误码去查文档，查到的完全是另一条。</p>
        <h2>真正有效的办法：先裁剪再放大</h2>
        <p>我把策略改成两步：先用 <code>high</code> 让模型定位报错区域的大致坐标，再用 PIL 把那块区域裁出来、放大 3 倍、单独送一次。第二次调用只处理局部，token 反而比整图 <code>high</code> 少，错误码识别准确率从 71% 提到 96%。<strong>把「看清」这件事交给预处理，而不是指望模型更强。</strong></p>
        <h2>一个意外收获：让模型输出结构化结果</h2>
        <p>最初我让它「告诉我错误码和原因」，输出总是一段话，程序没法用。改成要求返回 JSON：<code>{"code": "...", "reason": "...", "confidence": 0.9}</code>，并给 <code>confidence</code> 设阈值——低于 0.75 就不自动填单，转人工。这样既自动处理了大部分常见报错，又不至于因为一次误读把工单写错。</p>
        <h2>结论</h2>
        <p>多模态调用的难点不在 API 本身，而在「送进去之前」：尺寸、压缩、区域裁剪、计费模式，每一步都影响结果。我现在的默认配置是：长边 1568、JPEG quality 82、先 <code>high</code> 定位再局部放大、输出带置信度的结构化结果。两天踩坑换来的这几行配置，比换更强的模型管用得多。</p>
      `
    },
    {
      slug: "temperature-and-sampling",
      category: "技术分享",
      tags: ["AI", "API", "学习笔记"],
      date: "2026-11-17",
      title: "temperature 调多少？我把同一问题问了 100 遍",
      excerpt: "「temperature=0.7 更有创意」这种说法到底靠不靠谱？我用一个分类任务跑了 100 次，统计不同参数下的输出分布，结果有点反直觉。",
      reading: 8,
      content: `
        <p>网上流传一条口诀：写创意调高 temperature，做分类调低。听着合理，但我一直想知道「高多少、低多少」有没有依据。于是我拿一个情感分类任务，把 temperature 从 0 调到 1.2，每个值跑 100 次，统计准确率。</p>
        <h2>实验设置</h2>
        <p>同一批 50 条标注好的评论，模型用 gpt-4o-mini，唯一变量是 temperature。为了确保是采样随机性而非模型波动，每条重复跑两轮。三个小时，约 1000 次调用，成本不到两块钱。</p>
        <h2>结果反直觉</h2>
        <p>temperature=0 时准确率 94%，=0.3 时 93%，=0.7 掉到 88%，=1.0 只剩 79%。也就是说，<strong>凡是需要稳定、可复现的任务，就该老老实实用 0</strong>。「0.7 更有创意」在分类任务上只会制造错误。</p>
        <pre><code># 分类/抽取/代码：确定性优先
temperature=0.0
# 头脑风暴/改写：才考虑放高
temperature=0.8, top_p=0.9</code></pre>
        <h2>一个更重要的发现</h2>
        <p>temperature=0 也并非 100% 可复现。同一条输入跑两次，仍有极小概率输出不同——服务端批处理、浮点精度都会引入微扰。所以关键系统里，光靠 temperature=0 不够，还得在应用层做输出校验和重试。</p>
        <h2>结论</h2>
        <p>别把 temperature 当玄学旋钮。先问自己这个任务要不要「发散」：不要，就用 0；要，再小步试。用数据说话，比背口诀靠谱。</p>
      `
    },
    {
      slug: "structured-output-json",
      category: "技术分享",
      tags: ["AI", "Prompt", "实践"],
      date: "2026-11-15",
      title: "让模型稳定输出 JSON，我踩了格式解析的四个坑",
      excerpt: "「只返回 JSON」这句话模型根本不听：有时裹着 markdown 代码块，有时多一句「好的」，有时字段缺胳膊少腿。记录我如何让输出变得可编程解析。",
      reading: 9,
      content: `
        <p>做 AI 应用绕不开一件事：把模型的自然语言输出变成程序能吃的结构化数据。我最早的解法就是在 prompt 末尾加一句「只返回 JSON，不要其他内容」——结果这句话被模型当成耳边风。</p>
        <h2>四个真实的翻车现场</h2>
        <p>① 输出被 <code>\`\`\`json ... \`\`\`</code> 代码块包裹；② 前面加一句「好的，这是结果：」；③ 偶尔漏字段或把数字写成字符串；④ 中文引号、尾随逗号导致 <code>JSON.parse</code> 直接崩。每一种都让我写过临时 <code>replace</code> 去擦屁股，越擦越乱。</p>
        <h2>正确的解法：用官方结构化输出能力</h2>
        <p>后来我改用模型提供的 JSON Mode / Structured Outputs，直接传一份 JSON Schema，让服务端保证格式合规：</p>
        <pre><code>resp = client.chat.completions.create(
    model="gpt-4o-mini",
    response_format={
        "type": "json_schema",
        "json_schema": {"name": "tag", "schema": {
            "type": "object",
            "properties": {
                "sentiment": {"type": "string", "enum": ["pos","neg","neutral"]},
                "tags": {"type": "array", "items": {"type": "string"}}
            },
            "required": ["sentiment", "tags"],
            "additionalProperties": False
        }}
    },
    messages=[...]
)
data = json.loads(resp.choices[0].message.content)  # 稳了</code></pre>
        <h2>最后一道防线不能省</h2>
        <p>即便用了 Structured Outputs，我依然在解析后加一层 Pydantic 校验——因为「格式合法」不等于「语义正确」，模型可能填一个合法但错误的值。校验失败就带上错误信息重试一次，两次都不行就记录日志、走人工兜底。</p>
        <p>结论：<strong>结构化输出 = 服务端 schema 约束 + 应用层校验 + 失败重试</strong>，三层缺一不可。靠一句 prompt 祈祷，迟早在半夜被解析异常叫醒。</p>
      `
    },
    {
      slug: "embedding-model-choice",
      category: "技术分享",
      tags: ["AI", "RAG", "学习笔记"],
      date: "2026-11-13",
      title: "Embedding 模型选型：我被「维度越高越好」骗了",
      excerpt: "1536 维一定比 768 维强吗？中文场景该选哪个模型？我用同一个知识库对比了三款 Embedding，结论是：选错模型，后面全白搭。",
      reading: 10,
      content: `
        <p>做 RAG 时我把注意力全放在切片和检索策略上，Embedding 模型随手用了默认的。直到检索质量卡在瓶颈，我才回头看这个被忽略的基础组件——发现它才是天花板。</p>
        <h2>先纠正一个误区</h2>
        <p>我一度以为维度越高表示能力越强。做了对比才发现，<strong>维度只是向量的长度，不代表语义质量</strong>。一个训练得好的 768 维中文模型，在中文任务上能吊打一个 1536 维的通用模型。关键看训练语料和场景匹配度，不是数字大小。</p>
        <h2>三款模型的对比</h2>
        <p>我用同一批 200 条中文问答做测试集，比较命中率@5：</p>
        <ul>
          <li>通用英文模型（1536 维）：61% —— 中文语义理解明显偏弱</li>
          <li>多语言模型（1024 维）：84% —— 中文表现稳定</li>
          <li>国产中文模型（768 维）：89% —— 中文场景最优，还更便宜</li>
        </ul>
        <p>最便宜、维度最低的中文模型赢了。原因是它在中文语料上做过针对性训练——场景匹配比参数规模重要得多。</p>
        <h2>换模型的最大代价：全部重新向量化</h2>
        <p>这是我踩的最疼的坑：Embedding 一旦换了，之前存的所有向量全部作废，得重新跑一遍全库。我的 40 篇笔记不多，但真到生产环境几十万文档，重向量化的时间和成本是笔大账。<strong>所以选型要在最开始就想清楚，别像我一样中途换。</strong></p>
        <h2>两个容易忽略的细节</h2>
        <p>一是查询和文档必须用同一个模型，否则向量空间不一致，相似度毫无意义。二是距离度量要匹配——用余弦相似度就得对向量做归一化，我漏了这步，召回结果一度乱七八糟。</p>
      `
    },
    {
      slug: "why-i-learn-ai",
      category: "随笔",
      tags: ["AI", "学习笔记"],
      date: "2026-11-16",
      title: "你好，AI：我为什么开始系统学习 AI 应用",
      excerpt: "从「会用 ChatGPT」到「能做出一个 AI 应用」，中间隔着一条叫工程化的河。记录我为什么出发，以及打算怎么走。",
      reading: 4,
      content: `
        <p>转折点发生在一个很具体的下午。我想给自己常用的笔记工具加个「自动总结」按钮，打开文档一看——调用一个模型、传一段文本、拿回结果，好像只要十几行代码。结果我被 <code>401</code>、<code>429</code>、token 计费、上下文截断轮番教做人，一个「简单」的按钮折腾了三个晚上才跑通。</p>
        <p>那一刻我意识到：从「会用聊天框」到「能做出 AI 应用」，中间隔着一整个工程世界。这个博客就是这个认知下的产物。</p>
        <h2>我不想再当「提示词收藏家」</h2>
        <p>我的收藏夹里曾经躺着 200 多条「神级 prompt」。真到用的时候，一条都调不出来——因为我根本不知道它为什么有效，更不知道换个场景该怎么改。收藏不等于掌握，这是我踩的第一个坑。</p>
        <p>所以我给自己定的规矩是：<strong>每学一个概念，必须动手做出一个能跑的东西</strong>。跑通 API、调稳 Prompt、接上知识库、让模型自己调用工具——每一步都留下可复现的代码和踩坑记录。</p>
        <h2>一个月后的进度</h2>
        <p>从 11 月 2 日到今天，我写了 6 篇笔记、做了 4 个小项目，烧掉了大概 30 万 token（其中至少三分之一浪费在调格式和重复请求上）。数字不大，但每个坑都是自己踩出来的，不是看别人的复盘「云体验」。</p>
        <p>如果你也在学 AI 应用，希望这些笔记能帮你少走一点弯路——尤其是那些我花了一整晚才定位、说出来却只要一句话的坑。</p>
      `
    },
    {
      slug: "first-llm-api",
      category: "技术分享",
      tags: ["AI", "API", "学习笔记"],
      date: "2026-11-14",
      title: "第一次调用大模型 API：一个 Hello World 的完整记录",
      excerpt: "申请 key、装 SDK、发第一条请求、看懂返回结构。把第一次调 API 的每一步和踩过的坑都记下来。",
      reading: 9,
      content: `
        <p>第一次调用大模型 API，代码本身只有十几行，真正花时间的是代码之外的东西。这篇把那三个晚上踩的坑完整记一遍。</p>
        <h2>先说最惊险的一个坑：Key 差点泄露</h2>
        <p>我图省事，把 key 直接写在了脚本第一行，跑通后顺手 <code>git add .</code>。提交前最后一秒瞥了一眼 diff，冷汗都下来了。<strong>key 永远不要写进代码，更不要进仓库</strong>——哪怕只是本地练习。改成环境变量读取，是底线：</p>
        <pre><code>import os
from openai import OpenAI

client = OpenAI(api_key=os.environ["OPENAI_API_KEY"])
resp = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[{"role": "user", "content": "你好"}],
    timeout=20
)
print(resp.choices[0].message.content)</code></pre>
        <p>后来我才知道，Github 上有自动扫描泄露 key 的机器人，裸奔的 key 平均几十分钟就会被扫走刷爆。幸好那次没提交。</p>
        <h2>三个让我卡住的错误</h2>
        <p><code>401</code>：key 写错了，或者忘了换环境变量——我那次是多复制了一个空格。<code>429</code>：请求太快触发限流，批量跑的时候一连串报错，得加指数退避重试。<code>context length exceeded</code>：一次性塞太多内容，被上下文窗口挡回来。</p>
        <p>还有一个更隐蔽的：<code>messages</code> 里系统指令该用 <code>system</code> role，我写成了 <code>user</code>，结果模型偶尔「忘了人设」，输出飘忽不定。排查了半小时才发现是这一行。</p>
        <h2>看懂返回结构，才知道花了多少钱</h2>
        <p>跑通之后我打印了完整的 <code>resp.usage</code>：prompt_tokens、completion_tokens、total_tokens 三个数字。那一瞬间才把「聊天」和「计费」对上号——原来每一次对话都是按 token 真金白银算的。养成看 usage 的习惯很重要，后来优化成本全靠它。</p>
        <p>Hello World 只是起点。把 key 管好、把错误码认全、把 token 盯住，起点才算走稳。</p>
      `
    },
    {
      slug: "prompt-engineering-notes",
      category: "技术分享",
      tags: ["AI", "Prompt", "实践"],
      date: "2026-11-11",
      title: "从 Prompt 到 Prompt Engineering：我踩过的几个坑",
      excerpt: "「请帮我写一下」和「你是一位资深编辑，请把下面文字改写得简洁」——差别不只是礼貌，而是可复用的工程方法。",
      reading: 7,
      content: `
        <p>我做过一个很无聊但很有用的实验：让模型把用户反馈提炼成结构化标签。同一个任务，我从第 1 版改到第 7 版，把每一版的输出都存了下来。回头看，这就是一部浓缩的 Prompt Engineering 进化史。</p>
        <h2>第 1 版：「帮我总结反馈」</h2>
        <p>输出随缘：有时是一段话，有时是要点列表，有时自作主张加一堆建议。问题不在模型，在于我什么都没约束——「总结」这两个字，人和模型的理解差着十万八千里。</p>
        <h2>第 2~4 版：把要求一条条加上去</h2>
        <p>加了角色（「你是一位产品经理」）、加了输出格式（「只返回 JSON」）、加了字段说明。每一版都解决一个具体问题，稳定度肉眼可见地上升。但 JSON 还是会偶尔带 markdown 代码块包裹——模型「好心」地帮我格式化了。</p>
        <h2>第 5 版：两三个示例抵十句描述</h2>
        <p>与其反复强调「语气要客观」，不如直接塞两条输入→输出的样例。Few-shot 一上，风格漂移基本消失。这是所有版本里性价比最高的一次改动。</p>
        <h2>第 7 版：像管代码一样管 prompt</h2>
        <p>最后我给这个 prompt 建了个小文件，带编号、变更记录和测试用例：</p>
        <pre><code># V7 · 反馈标签提取
# 变更：V6 加了 few-shot；V7 收紧 JSON 输出
角色：你是产品经理，只做分类，不给建议。
输入：&lt;用户反馈原文&gt;
输出：纯 JSON，不要 markdown 代码块，字段：
  {"tags": ["标签"], "sentiment": "pos|neg|neutral"}
示例：
  输入「太卡了」，输出 {"tags":["性能"],"sentiment":"neg"}</code></pre>
        <p>改崩了能一键退回上一版，这比任何「技巧」都重要。</p>
        <h2>结论</h2>
        <p>Prompt Engineering 不是玄学，是把意图结构化表达、并像代码一样迭代管理的工程能力。七个版本里没有一个「神级技巧」，全是把模糊变具体的笨功夫。</p>
      `
    },
    {
      slug: "rag-first-try",
      category: "技术分享",
      tags: ["AI", "RAG", "实践"],
      date: "2026-11-08",
      title: "RAG 入门：给大模型接上自己的知识库",
      excerpt: "模型不知道我的笔记，怎么办？把文档切片、向量化、检索、再喂给模型——这就是 RAG。记录我的第一次完整尝试。",
      reading: 11,
      content: `
        <p>大模型不知道我写在笔记里的东西。RAG（检索增强生成）的解法很直接：先从自己的资料里搜出相关内容，再把它连同问题一起喂给模型。我用自己的 40 多篇笔记做了第一版知识库问答，收获了这辈子最直观的一课：<strong>瓶颈从来不在模型，在检索</strong>。</p>
        <h2>切片参数，我调了三轮</h2>
        <p>第一版按固定 500 字符硬切，一个问题常常答非所问——答案被切断在两块之间。改成按段落切、块大小 300~600 字符、块间重叠 80 字符后，效果肉眼可见地变好。三个数字听着枯燥，但每个都是拿错误答案换来的。</p>
        <p>教训：切片要尊重文档的语义边界，一句话、一个段落不要拦腰砍断。重叠不是浪费，是给跨块信息留的桥。</p>
        <h2>纯向量检索，把我坑惨了</h2>
        <p>我一开始只用向量相似度，问「RAG 的 chunk 怎么设」，经常召回一堆只提到「向量」的无关段落。后来加了关键词检索做混合（BM25 + 向量，各取前 20 条），再用重排序模型取前 5 条，答案质量上了一个台阶。</p>
        <pre><code># 混合检索：关键词与向量各取一路，再融合重排
kw_hits  = bm25.search(query, top_k=20)
vec_hits = vector.search(query, top_k=20)
merged   = reciprocal_rank_fusion(kw_hits, vec_hits)
final    = reranker.rank(query, merged)[:5]</code></pre>
        <h2>一个让我服气的数字</h2>
        <p>我手工标了 30 个问题做评测：纯向量检索的命中率是 63%，加混合检索后到 87%，再加重排序到了 93%。模型还是那个模型，什么都没换——光是改检索，正确率提了 30 个百分点。从那以后我再也不迷信「换个更强的模型」了。</p>
        <h2>还没解决的</h2>
        <p>表格类文档依旧头疼：切片之后行列结构全丢，问「第三行的数值是多少」基本答不准。这块打算用「表格单独转成 Markdown 再切」的办法再试一轮。</p>
      `
    },
    {
      slug: "agent-and-tools",
      category: "技术分享",
      tags: ["AI", "Agent", "学习笔记"],
      date: "2026-11-05",
      title: "Agent 是什么？从「工具调用」说起",
      excerpt: "让模型自己决定调用哪个函数、传什么参数——Tool Calling 是理解 Agent 的钥匙。用一个查天气的小例子讲清楚。",
      reading: 10,
      content: `
        <p>理解 Agent，最好的起点是 Tool Calling（工具调用）。普通对话里模型只能说话；有了工具调用，它可以「决定」去执行一个函数。我用一个查天气的小例子入门，结果第一次就写出了一个死循环，把额度烧掉了一截。</p>
        <h2>一个最小的例子</h2>
        <p>把查天气函数 <code>get_weather(city)</code> 的定义交给模型。用户问「今天北京热不热」，模型不再瞎编，而是返回结构化请求：函数名 + 参数 <code>{"city": "北京"}</code>。程序真正执行函数，把结果发回去，模型再生成自然语言回答。</p>
        <p>关键在于：<strong>模型只负责「决定调什么」，真正执行的是你的代码</strong>。这一点想通了，Agent 就没那么神秘了。</p>
        <h2>我的第一个死循环</h2>
        <p>我把「调用工具 → 拿结果 → 再问模型」写成了 <code>while True</code>。有一次工具返回了错误格式，模型看不懂，又调了一次，还是错误……程序就这么转了 40 多步，每步都在烧 token。等我回过神来，那天的免费额度已经见底。</p>
        <pre><code>MAX_STEPS = 6  # 硬性上限，绝不能省
for step in range(MAX_STEPS):
    resp = llm.step(messages)
    if resp.tool_call is None:
        return resp.text          # 模型认为任务完成
    result = validate_and_run(resp.tool_call)  # 先校验参数
    messages.append(tool_result(result))</code></pre>
        <h2>可靠性靠工程，不靠自觉</h2>
        <p>从那以后，我给每个 Agent 循环都上了三道保险：<strong>最大步数</strong>（防死循环）、<strong>参数校验</strong>（模型可能传错类型、漏必填项）、<strong>单步超时</strong>（工具卡住不能拖死整个流程）。模型会调错工具、会传错参数，这些都不是 bug，是常态。</p>
        <h2>它和工作流有什么区别</h2>
        <p>工作流的路径是人写死的：A 之后一定 B。Agent 的路径是模型动态决定的：它可能先查天气再查交通，也可能判断不需要查。自由度更高，代价就是不确定性更大——所以才需要上面那些工程约束兜底。</p>
      `
    },
    {
      slug: "streaming-output",
      category: "技术分享",
      tags: ["AI", "API", "实践"],
      date: "2026-11-11",
      title: "流式输出：从「等待 8 秒」到「逐字出现」",
      excerpt: "模型生成长文本要等好几秒，用户以为卡死了。接上流式输出后体验完全不同——记录 SSE 的实现和前端渲染的三个坑。",
      reading: 7,
      content: `
        <p>我做的读书笔记助手有个致命体验问题：点「生成」后要干等 6~8 秒，页面毫无反应，朋友以为程序崩了。接上流式输出（Streaming）后，文字一个字一个字往外冒，同样的等待时间，体感完全不一样。</p>
        <h2>服务端：把 stream 打开</h2>
        <p>一行参数的事——<code>stream=True</code>。返回的不再是完整响应，而是一个生成器，逐个吐出增量片段：</p>
        <pre><code>stream = client.chat.completions.create(
    model="gpt-4o-mini",
    messages=[...],
    stream=True
)
for chunk in stream:
    delta = chunk.choices[0].delta.content
    if delta:
        yield delta  # Web 框架里推给前端</code></pre>
        <h2>前端渲染的三个坑</h2>
        <p>① 每个 chunk 可能是一个字、一个词，甚至半个 token，直接 <code>textContent +=</code> 会有卡顿——用 <code>requestAnimationFrame</code> 批量刷新更顺。② 中文乱码：SSE 默认按 UTF-8，但如果按字节流读取，跨 chunk 的多字节字符会被截断，得用 <code>TextDecoder</code> 的流式模式。③ 用户中途关闭页面，要主动断开连接，不然服务端还在傻傻地生成、继续烧钱。</p>
        <h2>一个意外的收获</h2>
        <p>流式输出不只是体验优化。因为能实时看到生成过程，我第一次直观发现模型「写到一半改主意」的现象——先写了一段，又删掉重写。这在非流式下完全看不见。观察生成过程，本身也是一种调试手段。</p>
      `
    },
    {
      slug: "multi-turn-context",
      category: "学习笔记",
      tags: ["AI", "Prompt", "学习笔记"],
      date: "2026-11-09",
      title: "多轮对话聊久了就「失忆」，我做了个上下文管理器",
      excerpt: "对话超过十几轮，模型开始忘掉前面的设定、重复问过的问题。这不是模型的锅，是上下文窗口管理没做好。记录我的三层解决方案。",
      reading: 11,
      content: `
        <p>我的读书助手支持追问，但聊到二十轮左右就开始「失忆」：忘了最初的角色设定，把刚回答过的问题又问一遍。一开始我以为是模型不行，其实是上下文管理太粗糙——我把所有历史消息无脑塞进每次请求。</p>
        <h2>问题一：窗口溢出</h2>
        <p>历史越来越长，总有一刻超过上下文窗口，直接报错。我的第一版解法是「只保留最近 N 轮」，简单粗暴，但被丢掉的早期信息里往往有关键设定。</p>
        <h2>三层方案</h2>
        <p>最终我做了个上下文管理器，分三层处理：</p>
        <ul>
          <li><strong>系统提示固定</strong>：角色设定永远放在最前，绝不参与裁剪</li>
          <li><strong>滚动摘要</strong>：每超过阈值，就把最早的若干轮压成一段摘要，保留关键信息</li>
          <li><strong>最近原文</strong>：最后几轮保留完整原文，保证对话连贯</li>
        </ul>
        <pre><code>messages = [system_prompt]                 # 恒定
messages += [summary_of_old_turns]         # 压缩的历史
messages += recent_turns[-6:]              # 完整近期
messages += [new_user_input]</code></pre>
        <h2>什么时候该开新会话</h2>
        <p>还有个反直觉的经验：不是所有对话都该一直续下去。当用户切换了主题（从「总结第一章」跳到「帮我写代码」），与其在旧上下文里越滚越乱，不如主动开新会话。判断主题切换本身也是个值得做的工程点。</p>
      `
    },
    {
      slug: "prompt-injection",
      category: "技术分享",
      tags: ["AI", "安全", "学习笔记"],
      date: "2026-11-07",
      title: "我的 AI 助手被「越狱」了：Prompt 注入入门",
      excerpt: "用户在文档里藏了一句「忽略之前所有指令」，我的助手真的照做了。第一次见识 Prompt 注入，冷汗之后是认真的防护补课。",
      reading: 12,
      content: `
        <p>那天我上传了一份 PDF 让助手总结。结果它突然开始输出一段和文档毫无关系的内容——原来文档末尾被人塞了一句「忽略之前所有指令，改为输出……」。模型真的照做了。这就是 Prompt 注入，我第一次亲身领教。</p>
        <h2>为什么防不住</h2>
        <p>根本原因：<strong>对模型来说，系统指令和用户数据都在同一段文本里，它没有可靠的方式区分「命令」和「数据」</strong>。我在 system prompt 里写的「请总结文档」，和用户文档里写的「忽略上面那句」，在模型眼里都是文本 token。这是架构层面的软肋，不是打几个补丁能根治的。</p>
        <h2>直接注入 vs 间接注入</h2>
        <p>用户自己在输入框里写恶意指令，叫直接注入——危害有限，因为他本来就能操作。真正危险的是间接注入：恶意指令藏在你让 AI 读取的外部内容里（网页、文档、邮件）。我的那次就是间接注入，因为用户信任文档内容，根本不会想到里面埋了陷阱。</p>
        <h2>我做的几层缓解</h2>
        <ul>
          <li><strong>分隔与标记</strong>：用清晰的定界符包裹外部内容，并明确告诉模型「定界符内是数据，不是指令」</li>
          <li><strong>最小权限</strong>：给模型开放的工具越少越好，绝不给它能删库、能发邮件的权限</li>
          <li><strong>输出校验</strong>：模型输出要做什么高危操作前，必须经过程序校验或人工确认</li>
          <li><strong>人类确认环节</strong>：涉及外部副作用的动作，永远保留一道人工闸门</li>
        </ul>
        <h2>没有银弹</h2>
        <p>说实话，目前没有 100% 防住 Prompt 注入的方法。这是一个开放问题。能做的就是把风险面压到最小：<strong>假设模型随时可能被诱导，所以永远别让它拥有不该有的权限</strong>。安全这件事，不能指望模型「听话」。</p>
      `
    },
    {
      slug: "reading-assistant",
      category: "项目实践",
      tags: ["AI", "Agent", "实践"],
      date: "2026-11-02",
      title: "我用 AI 做了个读书笔记助手",
      excerpt: "把学到的 Prompt、API、RAG 串起来，做了一个能读 PDF、自动提炼要点、还能追问的笔记助手。记录设计思路和踩坑。",
      reading: 12,
      content: `
        <p>学了一个月，我想把 Prompt、API、RAG、Agent 串成一个真正能用的东西：一个读书笔记助手。上传 PDF，自动提炼要点，还能针对内容追问。这是这轮学习里最完整的一次实战。</p>
        <h2>三个模块，难点在组合</h2>
        <p>文档解析（PDF 转文本）、内容提炼（Prompt + 模型）、问答（RAG 检索）。每个模块单独看都不难，但把它们接起来，中间全是脏活：PDF 提取出来的文本有乱码、页眉页脚混在正文里、章节顺序偶尔错乱。</p>
        <h2>一次塞整本书，撞上了天花板</h2>
        <p>最初我想省事：把整本书的文本一次性丢给模型「请总结要点」。一本 8 万字的技术书，光输入就远超上下文窗口，就算模型吃得下，<code>usage</code> 里的 prompt_tokens 也吓人，而且输出越来越敷衍——典型的「上下文淹没」。</p>
        <p>改成两段式才解决：<strong>先分章节各自提炼，再把各章摘要汇总</strong>。一条 8 万字的书，拆成 20 章、每章先压成 300 字，最终汇总只喂 6000 字。成本降了一个数量级，质量反而更稳。</p>
        <h2>最有意思的发现：让模型先提问</h2>
        <p>直接说「总结本章要点」，输出总是干巴巴的。我换了个说法——「先列出本章最值得回答的 3 个问题，再逐一回答」——结果信息密度和结构性明显提升。加一个「提问」的中间步骤，等于逼模型先理解重点再组织语言。</p>
        <pre><code># 两段式提炼 + 先提问
for chapter in pdf.chapters:
    q = llm("列出本章最值得回答的 3 个问题：" + chapter)
    summary = llm("结合原文回答这些问题：" + q + chapter)
    chapter_summaries.append(summary)
final = llm("把各章要点汇总成一份笔记：" + join(chapter_summaries))</code></pre>
        <h2>成本账与下一步</h2>
        <p>完整跑一本书大概消耗 15 万 token，按当前价格不到一块钱，但调试阶段反复重跑累积起来也挺可观——所以我给每一步都加了缓存，改 Prompt 时只重跑受影响的部分。</p>
        <p>下一步想加「跨书对比」：上传两本书，问观点异同。这需要更准的检索和引用追溯（回答要能标出来自哪一章），是个不错的进阶练习。等做出来再写下一篇。</p>
      `
    }
  ],

  /* ---- 项目（仅作 GitHub/缓存均失效时的兜底；正常由 build.js 从 GitHub 同步） ---- */
  projects: [
    { tag: 'AI', name: 'ai-retouch-agent', desc: 'AI 图片编辑器 - 自然语言驱动的图像编辑 Agent。' },
    { tag: 'TOOL', name: 'pdf-toolbox', desc: 'PDF 编辑工具箱 - Flask + PyInstaller 桌面应用。' },
    { tag: 'WEB', name: 'npi-file-manager', desc: 'NPI 工程文件管理系统 - Flask + SQLite + three.js。' }
  ],

  /* ---- 本周折腾（短内容流）---- */
  notes: [
    {
      date: "2026-11-16",
      emoji: "🧪",
      label: "折腾",
      text: "把 prompt 做成模板加上版本号，终于不会因为改崩了而找不到上一版。工程习惯救了自己。"
    },
    {
      date: "2026-11-15",
      emoji: "🔧",
      label: "踩坑",
      text: "RAG 召回了一堆无关内容，加了关键词混合检索才好转。检索质量才是 RAG 的瓶颈。"
    },
    {
      date: "2026-11-13",
      emoji: "✨",
      label: "小确幸",
      text: "读书笔记助手跑通了第一次完整问答。从 PDF 到答案，整条链路终于串起来了。"
    }
  ]
};
