## 创建支付订单

接口介绍：用于创建一笔支付订单，业务方传入用户、金额和业务订单号后返回支付订单号。

接入方式：http

请求地址：POST /api/pay/order/create

### 入参

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| userId | string | 是 | 用户 ID |
| amount | number | 是 | 支付金额，单位分 |
| bizOrderNo | string | 是 | 业务订单号 |

### 出参

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| payOrderId | string | 支付订单号 |
| status | string | 支付订单状态 |

## 查询支付订单

接口描述：按照支付订单号查询支付订单状态。

调用方式：http

请求地址：GET /api/pay/order/detail

### 请求参数

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| payOrderId | string | 是 | 支付订单号 |

### 响应参数

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| status | string | 支付订单状态 |
