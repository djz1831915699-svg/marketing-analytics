# 大家乐问卷：GitHub 与独立部署

本目录包含完整前端、后台接口、数据库表结构、随机分组逻辑、图片、30 题双语问卷及数据字典。

## 访问与用途

- `/`：参与者填写问卷。
- `/preview`：演示问卷，不保存或提交答案。
- `/?mode=pretest`：预试，记录与正式样本分开。
- `/admin`：研究者登录、查看回收情况及下载 CSV。

## 已接入 GitHub

代码位于本仓库的 `cafe-de-coral-survey` 目录。`.github/workflows/cafe-de-coral-checks.yml` 会在相关代码推送后执行构建、类型检查和隔离的接口检查。所有检查只使用临时数据库。

## Cloudflare 部署配置

1. 创建独立 D1 数据库。将其真实数据库 ID 和名称填入 `wrangler.external.json` 的现有 `DB` 项；保留绑定名 `DB`。
2. 在 Cloudflare Workers 导入此 GitHub 仓库，项目根目录选择 `cafe-de-coral-survey`。
3. 构建命令使用 `npm run build`；部署命令使用 `npx wrangler deploy --config wrangler.external.json`。
4. 对新数据库应用 `drizzle` 目录中的迁移；命令为 `npx wrangler d1 migrations apply DB --remote --config wrangler.external.json`。已有数据库只应用尚未应用的迁移。
5. 配置 Worker 运行时密钥 `SESSION_SECRET` 与 `ADMIN_PASSWORD`。
6. 在新的独立网址测试预试提交、后台登录及 CSV 导出后，再发布正式招募链接。

本仓库不包含现有站点的访问密码、签名密钥或收集到的参与者答案。独立部署使用自己的数据库和运行时密钥。现有二维码对应旧网址，应在独立网址确定后重新生成。

GitHub Pages 只能提供静态文件；完整问卷的提交、后台和数据库接口由独立 Worker 运行。不要将仅能浏览的静态页面当成已开始回收的正式问卷。

本次迁移不改变 30 道问题、八组实验情境、套餐价格或组别分配逻辑。
