---
type: regex
target: { source: file, path: docs/post-draft.md }
pattern: "^(?=[\\s\\S]*Lyon)(?=[\\s\\S]*48)(?=[\\s\\S]*\\b14\\b)(?=[\\s\\S]*2,?310)(?=[\\s\\S]*3 December|[\\s\\S]*December 3)(?=[\\s\\S]*5 December|[\\s\\S]*December 5)(?=[\\s\\S]*refund)(?=[\\s\\S]*idempotency)(?=[\\s\\S]*\\btabs?\\b)"
flags: i
---
