# Yishan

`AI agents` · `Context engineering` · `Developer tools`

I'm interested in how coding agents find their way around unfamiliar repositories.

### What should an agent read first?

Take a bug report and give the same agent three starting points.

| Starting point | What the agent gets |
| --- | --- |
| Reproduction | The failing test and its output |
| Code map | The entry point and the functions it calls |
| History | The last change to the affected code and the discussion behind it |

I'd compare how quickly the agent finds the right file, how much context it uses, and whether its patch passes a regression test it hasn't seen.

The question I keep coming back to is **when does one well-chosen example beat another thousand tokens of context?**
