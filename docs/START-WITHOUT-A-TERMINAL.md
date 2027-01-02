# Start without a terminal

For people who don't write code, or are just starting. You don't install any program. You add one skill to an AI app that you may already use, by clicking.

A **skill** is a note that tells your AI how to do a job. This one is called **new-to-code**. Your AI answers as it always does, and before it sends the answer it checks for things that trip up beginners:

- a word you may not know;
- a step that fails without telling you, such as Windows hiding the end of a file name;
- instructions that only fit a computer you don't have;
- private things, such as your address, on a page you are about to put online.

## Things you can ask

Copy one, and change the words to fit you. These work without the skill too.

| You want to | Write something like |
|:--|:--|
| Understand something | "What does this mean? I don't write code." and paste it |
| Learn | "Teach me to code, one small step at a time. I'd like to make a page with my recipes." |
| Make a page | "Make me a web page for my sewing repairs, and tell me how to open it." |
| Get past an error | "My page is blank and there is a red message." and paste the message and the code |
| Plan an idea | "I have an idea for an app where neighbours lend each other tools. What do I do first?" |
| Check that something is safe | "A website says to paste this in my computer. Should I?" |

## In the Claude app

This works at [claude.ai](https://claude.ai) in your browser and in the Claude app on a computer.

1. In the menu on the left, click **Plugins**. If you don't see it, open [claude.ai/customize/plugins](https://claude.ai/customize/plugins).
2. Click **Add**, then **Add marketplace**.
3. Type `kensaurus/skills` and confirm.
4. Choose **kenji starter** and click **Add**. You will also see **kenji skills** in the list. That is the big pack for people who write code, and the chat app can't install it.
5. Start a new chat and write what you want. If you want to be sure the skill is used, type `/` and choose **new-to-code**.

**Is there no "Add marketplace"?** Download [kenji-starter.zip](https://kensaurus.github.io/skills/kenji-starter.zip), then click **Add**, **Upload plugin**, and choose that file. You don't need to unpack it. If your work or school pays for Claude, somebody there may have to allow it.

Claude saves it to your account, so it is there on your phone too.

## In the Gemini app

You need a computer, a personal Google account, and to be 18 or older.

1. Download [kenji-starter.zip](https://kensaurus.github.io/skills/kenji-starter.zip) and unpack it. On Windows, right-click it and choose **Extract All**. On a Mac, double-click it.
2. In Gemini, open **Settings**, then **Skills**, then **Upload**.
3. Choose the folder `new-to-code`, which is inside `skills`.

## In ChatGPT

OpenAI lists skills for Business, Enterprise, Healthcare and Edu accounts. Free, Plus and Pro are not on that list. If you have one of those accounts, open **Plugins**, then the **Skills** tab, then **Add**, then **Upload from your computer**.

## In any other AI app

Open [the skill](../plugins/kenji-starter/skills/new-to-code/SKILL.md), copy its text, paste it into a new chat, and write your question under it. It works for that one chat.

## Good to know

- **The skill is only text.** It runs no program on your computer and sends nothing to us. Your chat goes to the company whose AI you use, as it always does.
- **AI makes mistakes.** Check anything about money, health or the law with a person.
- **Never paste a password or a bank code** into a chat, even if it asks.

## Does it help?

We asked Claude 24 beginner questions, once with this skill and once without it. Two reviewers compared the answers without knowing which was which. The answer with the skill won 19 times and the plain one 5 times. Most wins were small, because Claude already answers beginners well. In 4 of the 24, Claude did not load the skill by itself; counting only the 20 where it did, it won 16.

The test used Claude Sonnet on 2026-12-26, one answer each way. We have not tested the skill in Gemini or ChatGPT.

## When you are ready for more

When you start to build real apps with Claude Code or Cursor, the full pack has 161 skills: [Getting started](GETTING-STARTED.md).

## Where these steps come from

Read on 2026-12-26: [plugins in Claude](https://claude.com/docs/plugins), [what works in which Claude app](https://claude.com/docs/plugins/platform-support), [skills in Gemini](https://support.google.com/gemini/answer/18560919), [skills in ChatGPT](https://help.openai.com/en/articles/20001066-skills-in-chatgpt). Buttons move and get new names. If a step doesn't match what you see, [tell us](https://github.com/kensaurus/skills/issues).
