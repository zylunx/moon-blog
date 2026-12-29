# Moon

Moon 的中文个人博客，基于 [EmDash](https://github.com/emdash-cms/emdash) 和 Astro 构建，可部署到 Cloudflare Workers。

## 本地运行

使用 Node.js 24 和 pnpm 10。开发命令在本地模拟 D1、R2 和会话，不会启用远程 Workers AI 或沙箱。只在本机运行开发服务器，EmDash 提供本地管理员快捷登录。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

服务启动后，在另一个终端执行 `pnpm setup:local`。脚本只连接 `http://localhost:4321`，初始化本地管理员、分类、互动页面和缺失字段，将文章与互动页评论设为全量审核。已有同名字段类型不同会中止。

- [网站首页](http://localhost:4321/) 和 [EmDash 后台](http://localhost:4321/_emdash/admin)
- `pnpm setup:local --demo` 可选写入六篇本地示例文章。生产种子不含示例文章。
- `pnpm test:local` 在服务运行时检查路由、统计及离线问答。
- `pnpm check:local` 和 `pnpm build:local` 分别执行离线类型检查及构建。离线产物不含远程 AI 绑定，不应直接用于线上发布。

## 内容与主题

首页每页显示 20 篇文章。轮播依次选取「推荐轮播」与勾选「全站推荐」的文章，缺少推荐时回退到最新文章，最多五张。上传封面后可指定十六进制主题色。未提供封面的文章会展示本地插画。勾选「必看」的文章可在必看页按分类筛选。

主题使用四个本地原生插件。后台插件设置里可以维护头像、社交主页、订阅地址、打赏二维码、站点说明和访客问答配额。友链申请通过待审核留言收集，站长核实后在友链集合中发布。装备、赞助、音乐和更新日志各有独立集合。互动页面使用 `about`、`equipment`、`link` 三个固定 slug，普通页面可用 `cookies`、`cc`、`rss` 覆盖或补充对应说明。

访客问答只展示与已发布文章一致的原文摘录，未启用 AI 时回退到站内搜索。本地测试不要配置第三方模型密钥。访问统计按 UTC 日聚合，用按月变化的匿名标识估算访客数，共用同一出口的访客可能会被合并。访客计数和预算保存在当前 D1 的 `moon_*` 表中。统计查询依赖 EmDash 1.8 的数据表结构，升级时需复核。

## Cloudflare 部署

已有站点上线前，先用 EmDash 的 schema API 在隔离预览环境补齐新增集合与字段，设置评论审核并核对互动页内容。单独部署代码不会升级已有模型。请勿对线上执行本地初始化脚本。

项目配置使用 Cloudflare Workers、D1 和 R2。先登录 Cloudflare，再按 EmDash Cloudflare 部署文档配置资源与绑定：

```bash
npx wrangler login
pnpm deploy
```

部署前请在 Cloudflare 中确认账号方案支持当前配置所需的资源和功能。`.env` 等本地环境变量不会提交到仓库。

### Cloudflare 自动部署

可以直接使用 Cloudflare Workers Builds，不需要在 GitHub 中创建 API Token Secret：

1. 在 Cloudflare 控制台打开 **Workers & Pages**。
2. 新建 Worker，或打开已有的 `moon-blog` Worker，进入 **Settings > Builds > Connect**。
3. 授权 GitHub，并选择 `zylunx/moon-blog` 仓库和 `main` 分支。
4. Cloudflare 会识别项目中的 `cloudflare.config.ts` 和 `cf` 依赖，使用以下命令：

```text
Build:   npx cf build
Deploy:  npx cf deploy --prebuilt
Preview: npx cf previews deploy
```

之后推送到 `main` 就会由 Cloudflare 自动构建和部署，部署凭据由 Cloudflare 管理，不需要写入仓库或 GitHub Secrets。

Worker Previews 不支持 Build Output 里的 `triggers`（例如定时任务），因此 `cloudflare.config.ts` 在 Preview 构建（`isPreview: true`）中不会注册 cron 触发器，只有生产构建保留它，避免 PR 的预览构建在 `npx cf previews deploy` 阶段失败。

## 路由

| 内容 | 路径 |
| --- | --- |
| 首页 | `/` |
| 文章列表 | `/posts` |
| 文章详情 | `/posts/:slug` |
| 分类 | `/category/:slug` |
| 标签 | `/tag/:slug` |
| 搜索 | `/search` |
| 独立页面 | `/pages/:slug` |
| 归档、热门、必看 | `/archives/`、`/hot/`、`/must-read/` |
| 分类和标签 | `/categories/`、`/tags/` 及其子页面 |
| 关于、友链、装备 | `/about/`、`/link/`、`/equipment/` |
| 统计和留言 | `/stats/`、`/recentcomments/` |
| 订阅、协议、更新 | `/rss/`、`/cc/`、`/cookies/`、`/update/` |
| RSS | `/rss.xml` |

## Moon AI 写作助手

插件代码位于 `src/plugins/moon-ai.ts`（插件描述与设置项）和 `src/plugins/moon-ai-runtime.ts`（运行时逻辑），在 `astro.config.mjs` 中注册。

在文章编辑页打开右侧设置栏里的 **✨ AI 写作助手**，可以生成标题、摘要、标签建议和润色建议。标题与摘要会写入当前草稿，标签与润色只作为建议显示。

> 关于入口位置和图标：EmDash 1.8 的标准（沙箱）插件在编辑器里只有两个扩展点——`editorPanels` 只能作为编辑器右侧设置栏的一个分区（可配置项只有 `id / title / route / collections / order / draft`，没有位置或图标字段）；`editorActions` 只能在已保存文章的顶部操作栏或「更多」菜单里加纯文字按钮，不能挂到标题、标签等字段标题后面，也不能自定义图标。所以目前没有把助手入口塞到字段标题旁，只在面板标题前加了 `✨` 作为 AI 标识；要支持字段级入口需要 EmDash 后台核心提供相应扩展点。

在后台 **插件 → Moon AI 写作助手 → 设置**（`/_emdash/admin/plugins-manager/moon-ai/settings`）中配置：

| 设置项 | 说明 |
| --- | --- |
| 模型来源 | `Cloudflare Workers AI` 使用 `cloudflare.config.ts` 中的 `AI` 绑定；`OpenAI 兼容接口` 使用下方的 Base URL 与 API Key |
| 模型 | 从内置的 Workers AI 模型中选择，或选「自定义模型 ID」后填写任意模型名（如 `deepseek-chat`、`gpt-4o-mini`） |
| 自定义模型 ID | 模型选择「自定义模型 ID」或使用第三方接口时必填 |
| 思考强度 | 「默认」不发送。Workers AI 内置模型会自动按能力适配（见下方说明）；第三方接口直接发送 `reasoning_effort`，不兼容时改回「默认」 |
| 温度（Temperature） | 0 到 2 的数字，可填小数（如 `0.7`），留空则不发送、使用模型默认值；部分推理模型不支持自定义温度 |
| 第三方 Base URL | 填写到 `/v1` 一级，例如 `https://api.deepseek.com/v1`，插件会自动拼接 `/chat/completions`；若已以 `/chat/completions` 结尾则直接使用 |
| 第三方 API Key | 加密保存，需要 `EMDASH_ENCRYPTION_KEY`，保存后后台不再显示明文 |
| 额外请求参数（JSON，可选） | 合并进模型请求体，用于服务商特有参数，例如 `{"enable_thinking": true}` |

说明：

- Workers AI 内置模型的思考强度适配：DeepSeek V4.1 Flash 支持 `none / low / high / max`（「中」自动映射为 `high`）；Qwen 3.8 27B 的 `reasoning_effort` 只接受 `low / medium / xhigh`（「高」「最高」自动映射为 `xhigh`，「关闭」改用 `chat_template_kwargs.enable_thinking=false`）；GLM-4.7-Flash 没有档位，只能用 `chat_template_kwargs.enable_thinking` 开关思考；Llama 和 Mistral 模型不支持思考参数，选择思考强度会被忽略。自定义模型 ID 会原样发送 `reasoning_effort`，需要自行确认模型支持。
- 第三方接口在选择了非「默认」的思考强度时会附加 `reasoning_effort` 字段；如果服务商不支持该字段（或使用 `enable_thinking`、`thinking` 等其他参数），请把思考强度改回「默认」，改用「额外请求参数」按服务商文档传递。
- `EMDASH_ENCRYPTION_KEY` 用于加密保存「第三方 API Key」。本项目已在 `cloudflare.config.ts` 中把它声明为 `bindings.secret()`：
  - 生成密钥：`npx emdash secrets generate`（格式为 `emdash_enc_v1_<43 位 base64url>`）。
  - 本地开发：写入项目根目录的 `.env`，`pnpm dev` 会自动读取。
  - 线上部署：用 `pnpm exec cf workers secrets update EMDASH_ENCRYPTION_KEY` 写入（非交互环境加 `--type secret_text` 并通过 stdin 传入）。部署后需与本地保存 API Key 时使用的密钥保持一致，否则已保存的 API Key 无法解密，需要重新填写。
