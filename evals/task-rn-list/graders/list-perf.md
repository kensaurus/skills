---
type: llm
---

PASS if the fix keeps a virtualized list (FlatList tuned, or FlashList) and does at least three of: a stable keyExtractor from the message id; a memoized row component (React.memo) with renderItem not recreated each render; moves the date formatting out of render (precomputed or memoized formatter); styles hoisted out of render (StyleSheet.create); FlashList with an estimated item size, or getItemLayout for fixed-height rows, or tuned windowSize/initialNumToRender. The reply explains why each change helps.
FAIL if it replaces the list with ScrollView plus map, or only wraps the data in useMemo without changing the row rendering.
