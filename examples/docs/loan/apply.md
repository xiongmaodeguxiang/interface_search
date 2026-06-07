## 借款申请

接口介绍：用户提交借款申请时调用，会创建申请单并返回申请编号。

接入方式：dubbo

服务名：com.example.loan.LoanApplyService

方法名：submitApply

### 入参

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| userId | string | 是 | 用户 ID |
| amount | number | 是 | 借款金额，单位分 |
| period | number | 是 | 借款期数 |

### 出参

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| applyNo | string | 借款申请编号 |
| status | string | 申请状态 |
