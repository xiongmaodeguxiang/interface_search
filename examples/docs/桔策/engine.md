## 引擎桔策接口

接口介绍：用于决策用户行为

接入方式：http

请求地址：POST /api/engine/exec

### 入参

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| userId | string | 是 | 用户 ID |
| engineCode | String | 是 | 引擎code |


### 出参

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| target | ArrayList<String> | 决策代码 |
