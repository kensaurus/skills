# X posts for 2.9.0 (drafts, English and Japanese)

Not posted yet. Each fits 280 weighted characters. Attach `docs/screenshots/sizes-chart-en.gif` to the English post and `docs/screenshots/sizes-chart-ja.gif` to the Japanese one; reply to each with `capture-evals.gif`.

English:

```
My longest agent skills were too long to survive context compaction. Claude Code keeps only the first 5,000 tokens of each loaded skill.

kenji 2.9.0 fits every skill under it. In one eval run, a debug case failed without the pack and passed with it.

https://github.com/kensaurus/skills
```

Japanese:

```
自作スキルの大きいものが、長すぎて文脈の圧縮を生き残れていませんでした。Claude Code は圧縮後、各スキルの先頭5,000トークンしか残しません。

2.9.0 で全スキルをその内側に収めました。

コード(MIT): https://github.com/kensaurus/skills
```

Reply with the eval capture (English):

```
Shorter only counts if the agent still does the job. Same request, with and without the pack, one run: the debugging case failed without it (FAIL FAIL FAIL) and passed with it. The other two passed both ways.
```

Reply with the eval capture (Japanese):

```
短くしても仕事ができなければ意味がありません。同じ依頼をスキル集あり・なしで1回ずつ比べると、デバッグのケースは、なしで不合格、ありで合格。ほかの2つはどちらでも合格でした。
```
