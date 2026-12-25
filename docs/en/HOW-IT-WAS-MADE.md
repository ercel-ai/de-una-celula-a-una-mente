# How it was made

In a day and a half, 23 to 25 December 2026, with [Claude Code](https://claude.com/claude-code), Anthropic's coding agent. We say so because it is part of what this repository shows: how far that time goes with that way of working, and what has to be watched.

## Who did what

- **Ercel** decided what was done and what was not, set the brand, turned down what was not convincing, and asked for the data to be visible and not just the animation.
- **Claude Code** programmed, trained, measured and wrote, split into several sessions at once: one for each AI, another for the piece that joins them and another for this repository.
- **Other sessions, which had built nothing**, reviewed it as adversaries. Their job was to find where we were lying.

Three times the person in charge changed the course the agent was on:

- **Threw out the first proposals.** The agent brought lists of ideas and a piece already under way. They were not convincing, and the request was to stop choosing on paper and see something new running. The four networks came out of that.
- **Was not satisfied with the film.** With the piece finished, the question was where the code and the experiments were: it looked like an animation. "Los datos" (the data), the section behind the piece, and this repository came out of that.
- **Asked for each piece to be judged separately, and kept polishing.** Five rounds of judges came out of that, along with the comparisons with Google's network and with hand-written rules, the prey that only practises escaping, the race over broken ground, a fourth drawing network that repeats itself less and several figures worse than the ones we had written down.

The judges, the reviewers and those who went over these numbers are agents too, not people.

None of the networks has a model from Anthropic or anyone else inside. They were trained from random numbers with the code that is here.

## What had to be watched

An agent that programs fast also makes mistakes fast, and reports them with the same confidence. These are the rules that worked for us:

1. **Tables and charts are not written by hand.** They come out of the data files, and a test fails if they say something else. The data for the current drawing network were copied by hand from the measurements; another test counts them again. The texts also contain figures written by hand. The page has a little over fifteen hundred such sentences. Another test compares about a thousand of them with the measurements; the rest have a note of why not: they describe the design, come from other people's work, or are counted by the page while you watch. Those in these documents were checked one by one by other sessions.
2. **Whoever measures is not whoever builds.** The exams were repeated on another machine, with the code rebuilt; the writer's, only in part: a quarter of the wounds, with the network from step 30,000. And they were trained again from scratch: the walker and the hunter, three times, and the writer, twice, up to step 30,000 of 51,000. That is how we found out that the walker on the page is the best of four runs. The second drawing network was compared blind with the first one: another session wrote the conditions beforehand, and the beginnings stayed encrypted until the end ([`resultados/a-ciegas/`](../../resultados/a-ciegas/LEEME.md)). The conditions for the third and the fourth were written by the session that trained them, also beforehand, though that cannot be proved from here ([one](../../resultados/primer-intento/PROTOCOLO.md) and [the other](../../resultados/variedad/PROTOCOLO.md)), and another session later measured what was missing: that is why we say that with a single try it ties with Google's and not that it wins.
3. **Before saying something is needed, put in its place the best that can be done without it, and tune it as hard as our own.** That is how six sentences already written fell: that brute force wins no games, that the messages between parts were essential, that walking needed a network, that getting up did too, that giving itself a mark is what gets the drawer recognised, and that our trainer was five times faster than PyTorch.
4. **What goes wrong is kept.** The discarded training runs have their logs, and [What went wrong](WHAT-WENT-WRONG.md) explains the ones that taught us most.
5. **The code was cleaned up afterwards, without changing what it does.** It was written in a hurry: cramped lines, one-letter names and up to five copies of the same trainer. Then the trainers, the engines and almost all the measuring programs were rewritten so that they can be read, and each piece was compared with the old one. The code of the scenes on the page (`web/`, `cuerpo/fuentes/`, `dibujo/fuente/pieza/` and `decide/decide.js`) has the same formatting but keeps many one- and two-letter names. The engines on the page come out the same byte for byte, and the trainers, with a single thread and the same seed, give the same numbers. Whoever checked it had not done the rewriting.

## What it cost

Four cores of a server processor, with no graphics card. How long each network takes is on its card. The data is public and free.
