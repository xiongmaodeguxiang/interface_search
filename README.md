# Interface Search MCP

本项目是一个本地 MCP Server，用于索引 Markdown 接口文档，并把接口搜索能力提供给 AI 智能体。适合在写代码时查询其他系统提供的 HTTP / Dubbo 接口信息。

它不会引入 ES、MySQL、Redis 等中间件。索引使用 MiniSearch 构建，并保存为本地 JSON 文件。

## 功能

- 启动时扫描指定目录下的 `.md` 文件。
- 支持多级文件夹，一级目录默认作为业务领域，例如 `payment`、`loan`。
- 如果文档目录是 Git 仓库，启动时可自动执行 `git pull --ff-only`。
- 使用 MiniSearch 做本地全文检索。
- 支持按业务领域、系统名、协议过滤。
- 支持接口名称、接口描述、HTTP 地址、Dubbo 服务和方法、入参、出参、Markdown 原文搜索。
- 通过 MCP 暴露接口搜索工具，供 Claude Desktop、Cursor、Cline、Cherry Studio 等 MCP 客户端使用。

## 目录结构

推荐接口文档目录类似这样：

```text
api-docs/
  payment/
    pay-core.md
    refund.md
  loan/
    apply.md
    repay.md
```

默认规则：

- `payment`、`loan` 这类一级目录会作为 `domain`。
- Markdown 文件名会作为 `system`，例如 `pay-core.md` 对应 `pay-core`。
- Markdown 中的二级标题或当前文件中最高层级的 `##` 到 `####` 标题，会被当作接口块。

## Markdown 推荐格式

HTTP 示例：

```markdown
## 创建支付订单

接口介绍：用于创建一笔支付订单。

接入方式：http

请求地址：POST /api/pay/order/create

### 入参

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| userId | string | 是 | 用户 ID |

### 出参

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| payOrderId | string | 支付订单号 |
```

Dubbo 示例：

```markdown
## 借款申请

接口介绍：用户提交借款申请时调用。

接入方式：dubbo

服务名：com.example.loan.LoanApplyService

方法名：submitApply

### 入参

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| userId | string | 是 | 用户 ID |
```

解析器对字段名称比较宽容，会尝试识别：

```text
接口介绍、接口描述、描述、说明
接入方式、协议、调用方式
请求地址、接口地址、HTTP地址、路径、URL
服务名、Dubbo服务、方法名、Dubbo方法
入参、请求参数、出参、返回参数、响应参数
```

## 安装和构建

```bash
npm install
npm run build
```

本地测试搜索：

```bash
npm run search -- 创建支付订单
npm run search -- 提交借款申请
```

手动刷新索引：

```bash
npm run refresh
```

## MCP 配置方式

MCP 配置的作用是告诉 AI 客户端：如何启动这个本地 MCP Server。

构建完成后，入口文件是：

```text
C:/Users/Administrator/Desktop/interface_search/dist/index.js
```

在 MCP 客户端里添加类似配置：

```json
{
  "mcpServers": {
    "interface-search": {
      "command": "node",
      "args": [
        "C:/Users/Administrator/Desktop/interface_search/dist/index.js"
      ],
      "env": {
        "INTERFACE_DOCS_DIR": "C:/work/api-docs",
        "INTERFACE_INDEX_DIR": "C:/work/api-docs/.mcp-interface-index",
        "INTERFACE_AUTO_PULL": "true"
      }
    }
  }
}
```

含义：

- `interface-search` 是 MCP 服务名。
- `command` 是启动命令，这里是 `node`。
- `args` 是 MCP Server 的 JS 入口文件。
- `env` 是传给 MCP Server 的环境变量，用来指定文档目录、索引目录和启动行为。

配置完成后，重启 MCP 客户端。AI 智能体就可以看到并调用本项目暴露的工具。

## Claude Desktop 配置示例

Windows 上 Claude Desktop 配置文件通常在：

```text
%APPDATA%\Claude\claude_desktop_config.json
```

示例：

```json
{
  "mcpServers": {
    "interface-search": {
      "command": "node",
      "args": [
        "C:/Users/Administrator/Desktop/interface_search/dist/index.js"
      ],
      "env": {
        "INTERFACE_DOCS_DIR": "C:/work/api-docs",
        "INTERFACE_AUTO_PULL": "true"
      }
    }
  }
}
```

## 项目配置

除了 MCP 客户端里的 `env`，项目也支持当前目录下的 `.interface-search.json`：

```json
{
  "docsDir": "./examples/docs",
  "indexDir": "./.mcp-interface-index",
  "autoPull": true,
  "autoRefreshOnStart": true,
  "defaultLimit": 5
}
```

配置优先级：

```text
环境变量 > .interface-search.json > 默认值
```

环境变量说明：

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `INTERFACE_DOCS_DIR` | Markdown 接口文档根目录 | `./docs` |
| `INTERFACE_INDEX_DIR` | 本地索引目录 | `<docsDir>/.mcp-interface-index` |
| `INTERFACE_AUTO_PULL` | 启动或刷新时是否自动 git pull | `true` |
| `INTERFACE_AUTO_REFRESH_ON_START` | 启动时是否检查并刷新索引 | `true` |
| `INTERFACE_DEFAULT_LIMIT` | 默认搜索返回数量 | `5` |

## MCP Tools

### search_interfaces

搜索接口。

入参：

```json
{
  "query": "创建支付订单",
  "domain": "payment",
  "protocol": "http",
  "system": "pay-core",
  "limit": 5
}
```

`domain`、`protocol`、`system`、`limit` 都是可选项。

返回：

```json
{
  "query": "创建支付订单",
  "results": [
    {
      "interfaceId": "payment/pay-core.md#创建支付订单-9e42ffa1",
      "score": 49.1076,
      "domain": "payment",
      "system": "pay-core",
      "interfaceName": "创建支付订单",
      "description": "用于创建一笔支付订单。",
      "protocol": "http",
      "pathOrMethod": "POST /api/pay/order/create",
      "matchedFields": ["interfaceName", "description"],
      "sourceFile": "payment/pay-core.md",
      "snippet": "## 创建支付订单 ..."
    }
  ]
}
```

### get_interface_detail

根据 `search_interfaces` 返回的 `interfaceId` 获取完整接口详情和 Markdown 原文块。

入参：

```json
{
  "interfaceId": "payment/pay-core.md#创建支付订单-9e42ffa1"
}
```

### list_domains

列出当前索引里的业务领域。

```json
{}
```

### refresh_index

手动刷新索引。如果文档目录是 Git 仓库，并且 `autoPull=true`，会先执行：

```bash
git -C <docsDir> pull --ff-only
```

然后重新扫描 Markdown 并构建 MiniSearch 索引。

### get_index_status

查看索引状态，包括文档目录、索引目录、文件数量、接口数量、Git pull 状态和警告信息。

## Git 自动更新策略

如果 `docsDir` 下存在 `.git`，则认为它是 Git 仓库。

默认启动时会执行：

```bash
git -C <docsDir> pull --ff-only
```

如果拉取失败，MCP Server 不会直接退出，会使用本地已有文档继续构建或加载索引，并在 `get_index_status` 中返回 warning。

## 索引文件

索引默认保存到：

```text
.mcp-interface-index/index.json
```

里面包含：

- 文档文件列表和修改时间。
- 解析后的接口记录。
- MiniSearch 序列化索引。
- 索引状态信息。

文档文件数量、修改时间或解析器版本变化时，会自动重建索引。

## AI 使用示例

你可以对 AI 说：

```text
我要接入支付领域的创建支付订单接口，先查接口文档，然后帮我写调用代码。
```

AI 可以调用：

```json
{
  "query": "创建支付订单",
  "domain": "payment"
}
```

如果只知道模糊描述：

```text
找一下借款领域提交申请的接口。
```

AI 可以调用：

```json
{
  "query": "提交申请",
  "domain": "loan"
}
```

## 常见问题

### 为什么搜索不到接口？

可以先运行：

```bash
npm run refresh
npm run search -- 你的关键词
```

再检查：

- `INTERFACE_DOCS_DIR` 是否指向正确目录。
- Markdown 文件是否是 `.md` 后缀。
- 接口内容是否在 `##` 到 `####` 标题下面。
- 是否传了过窄的 `domain`、`protocol` 或 `system` 过滤条件。

### MCP 配置后为什么客户端看不到工具？

通常检查这几项：

- 是否已经执行 `npm run build`。
- `args` 里的 `dist/index.js` 是否是绝对路径。
- `node` 是否在系统 PATH 中。
- 修改 MCP 配置后是否重启了客户端。
- JSON 配置是否有语法错误。

### 是否支持非 Git 文档目录？

支持。如果文档目录不是 Git 仓库，启动时不会执行 pull，直接扫描本地文件。
