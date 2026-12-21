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
