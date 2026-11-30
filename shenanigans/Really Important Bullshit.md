# Really Important Bullshit

A record of the current BTD5Ever endgame upgrade concepts. This is design documentation, not an implementation spec.

## Tetronics

Tetronics are tower-specific Tier 6 evolutions. They extend a tower's existing upgrade path beyond Tier 5.

### Creating a T6

To create a Tetronic:

1. Own the relevant Tier 5 tower.
2. Sacrifice additional Tier 4 towers from that **same upgrade path**.
3. The required number of T4 sacrifices depends on the tower and its pricing. The current intended range is **2–6 T4 towers**.
4. The T5 tower evolves into its corresponding T6.

The T5 being upgraded is part of the requirement; it is not an extra sacrifice on top of the T4 count.

### Known Tetronic concepts

#### Omni Dreadnaut

- Evolves from **Ultra Juggernaut (T5)**.
- This is the T6 for the Juggernaut upgrade path.

#### Saint of the Sun

- Evolves from the **Super Monkey Fan Club / Plasma Monkey Fan Club** upgrade path at T6.
- Its defining effect is transforming nearby Dart Monkeys into **Sun Avatars**.
- It should also have its own offensive identity, rather than existing only as an aura tower.
- The exact aura radius, transformation behavior, and balance are not decided yet.

## Paragons

Paragons are a separate fusion-based progression system, beyond ordinary path upgrades.

There are two Paragon levels:

- **Normal Paragon**
- **Transcendental Paragon**

### Transcendental Paragons

A Transcendental Paragon requires **all four T6 Tetronics**.

This makes it a much later and more powerful fusion than an ordinary Paragon.

The exact distinction between the Normal Paragon recipe and the Transcendental Paragon recipe still needs to be specified. Do not silently assume they use the same requirements.

## Progression summary

```text
T5 tower
  + 2–6 T4 towers from the same path
  |
  v
T6 Tetronic

Four T6 Tetronics
  |
  v
Transcendental Paragon
```

## Design constraints

- Tetronic sacrifice requirements are tower-specific, based on tower identity and pricing.
- T4 sacrifices must come from the same path as the T5 being evolved.
- BTD5Ever uses four upgrade paths and four-slot notation, such as `0-0-0-0`.
- Normal Paragons and Transcendental Paragons are distinct progression levels.
- These systems are late-game concepts. Their exact prices, abilities, fusion rules, and balance remain open design work.
