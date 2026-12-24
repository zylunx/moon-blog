# Moon

Moon 的中文个人博客，基于 [EmDash](https://github.com/emdash-cms/emdash) 和 Astro 构建，可部署到 Cloudflare Workers。

## 功能

- 中文博客首页、文章列表与文章详情
- 分类、标签、全文搜索与 RSS
- EmDash 内容管理后台：`/_emdash/admin`
- 适配桌面和移动设备，支持明暗主题

## 本地开发

需要 Node.js 与 pnpm。安装依赖并启动开发服务器：

```bash
pnpm install
pnpm dev
```

打开 `http://localhost:4321` 查看站点，访问 `http://localhost:4321/_emdash/admin` 管理内容。

## Cloudflare 部署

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
