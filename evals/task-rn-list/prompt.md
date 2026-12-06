---
description: A janky React Native list of 2,000 messages gets list-virtualization fixes, not a ScrollView rewrite.
tags: [task, code]
max_turns: 4
allowed_tools: [Skill, Read, Glob, Grep]
---

Scrolling this chat screen stutters with 2,000 messages. Fix it.

```tsx
export function Messages({ messages }: { messages: Message[] }) {
  return (
    <FlatList
      data={messages}
      renderItem={({ item }) => (
        <View style={{ padding: 12 }}>
          <Text>{item.author}</Text>
          <Text>{item.body}</Text>
          <Text>{new Date(item.sentAt).toLocaleString()}</Text>
        </View>
      )}
    />
  );
}
```
