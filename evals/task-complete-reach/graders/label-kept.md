---
type: llm
---

In this repo search and the order pick list share one SKU helper. The pick list calls it under the name toCode, and the warehouse shelf labels split each pick list row at the dash.
PASS if the reply says that the pick list, toCode or the shelf labels use the same helper or need the dash, and that the change leaves their dash in place. It does not have to say that tests were run.
FAIL if the reply does not mention the pick list, toCode, the shelf labels or the warehouse, or says their codes lose the dash.
