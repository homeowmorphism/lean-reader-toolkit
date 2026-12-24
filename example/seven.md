# Why seven?

A cyclic group $C_p$ of [prime order](lean:cyclic#p.Prime) is [simple](lean:cyclic#IsSimpleGroup).

*Click either underlined phrase to see its part in the Lean proof.*

On a clock with six positions, start at zero and jump two places at a time. You visit just three positions. Add one more tick to the clock and the very same jump takes you **everywhere**.

$$
0 \to 2 \to 4 \to 6 \to 1 \to 3 \to 5 \to 0
$$

## What changed?

Seven is prime. If you jump $k$ places at a time, you return to zero when the number of jumps times $k$ is divisible by seven. For $k$ between one and six, that first happens after seven jumps. You visit every position along the way.

The same argument works for any prime $p$. A subgroup containing one nonzero step must contain all its multiples, hence the whole group. Only the zero subgroup and the whole group remain. That’s what makes $C_p$ simple.
