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
