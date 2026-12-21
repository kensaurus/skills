# 0022. Score the pack by outcome, and measure routing text before changing it

Status: Accepted            Date: 2026-12-21

## Context

The evals counted how often the right skill loaded. A loaded skill is not a
better answer: on `task-debug-cross-layer` the pack passed 2 of 2 and so did a
run without it, at about $0.34 and $0.12 a run (`evals/README.md`). A preprint
on skill libraries for coding agents reports that strengthening routing or
adherence "changes agent behavior without significant resolution gains", while
broadening verification scope improved resolution
([arXiv 2612.26833](https://arxiv.org/abs/2612.26833v1), abstract read
2026-12-21). An outside review of 2.16.0 asked for outcome metrics and found,
with a keyword ranker, that trigger phrases route as well as full descriptions
at about half the text, while the generated `/kenji` index dropped them.

## Decision

1. **Outcome first.** `eval:score` reports net improvement, (rescued − broken)
   / paired cases, and cost per success per arm, over task cases. `route-*`
   cases are reported as activation, apart. A failed `no-*` guard grader fails
   the run whatever its answer.
2. **Compare like with like.** Runs with the pack count for the newest pack
   version only; a case whose prompt, graders or scaffold changed starts over;
   runs that never started are left out.
3. **Measure routing text offline before a live eval.** `eval:routing` ranks
   skills with BM25 for several versions of the text. The `/kenji` index lines
   carry the summary and the trigger phrases, chosen by that measurement, and
   `npm test` holds its score at a floor.
4. **Descriptions do not change on the offline score alone.** Reworded
   descriptions were tried live on 2026-12-20 and did not make `debug-error`
   load (1 of 4); a keyword ranker is a first check, and a description change
   still needs the live route cases (ADR-0016).
5. **Detail a run may not need loads on demand.** A skill whose later phases
   apply to only some requests keeps them in a reference and says when to
   read it (`debug-error` fix phases, `research` web search).

## Rejected alternatives

- **Embeddings or a vector index for routing:** a dependency and a runtime
  cost before the plain text has been measured; BM25 already separates the
  representations.
- **Optimize activation rate:** it rewards loading a skill that does not
  change the result and adds cost.
- **Ship an optimizer (GEPA, SkillOpt) in the pack:** the runtime stays free
  of dependencies; the tuning loop is an optional, author-side phase in
  `enhance-skill-prompts`.

## Consequences

The proof pages report cost per success next to pass rates, including where
the pack costs more for the same result. Six intent cases pass both ways
today and are kept as guards. The index text grows from about 18,000 to
30,000 characters across all skills (34,031 bytes in the five index files),
and a lookup reads one file at a time.
