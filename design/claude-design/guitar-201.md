---
type: lesson
locator: Lesson 07
series: Guitar, Second Year
---
# Guitar 201: the circle of fifths

## Objective

Use the circle of fifths to work out which chords belong to a key, and why some changes sound like coming home.

### Assumed

- You can play open G, C, D, Em and Am, and change between them in time
- You can read chord diagrams and tab
- Barre chords are new, or still hard. That's fine.

## Why fifths

:::margin
**Interval** The distance between two notes, counted in semitones. A fifth is seven.
:::

:::margin
Why does a fifth sound so stable?
:::

Two notes a fifth apart vibrate in a ratio of almost exactly 3 to 2: every third wave of the higher note lines up with every second wave of the lower one. That near-perfect overlap is why a fifth sounds stable, and why it is the strongest move in Western harmony.

On a guitar in equal temperament, each semitone multiplies the frequency by $2^{1/12}$, so a fifth is

$$\frac{f_{\text{fifth}}}{f_{\text{root}}} = 2^{7/12} \approx 1.4983 \approx \frac{3}{2}$$

Stack twelve pure fifths and you almost land back on the note you started from, seven octaves up:

$(3/2)^{12} \approx 129.75 \qquad 2^{7} = 128$

The small gap is the Pythagorean comma. Equal temperament spreads it across all twelve fifths, so the circle closes exactly.

## The circle

:::margin
**Key** A set of seven notes, and the chords built from them, that sound at home together.
:::

Walk clockwise and each key is a fifth above the last: C, G, D, A, adding one sharp each time. Walk anticlockwise and you add flats instead. The inner ring holds each key's relative minor, which uses the same notes.

![The circle of fifths. The shaded slice is the key of G: G, C and D on the outside, Em, Am and Bm inside.|300](circle-of-fifths.png)

Any three neighbours on the outer ring, plus the three minors inside them, are the six chords you will use most in a key. For G, that is the slice from C to D.

| Degree | I | ii | iii | IV | V | vi |
| --- | --- | --- | --- | --- | --- | --- |
| **Key of G** | G | Am | Bm | C | D | Em |
| **Key of C** | C | Dm | Em | F | G | Am |

> [!tip] Reading the slice
> The key you are in sits in the middle. Its left neighbour is IV, its right neighbour is V, and the three minors underneath are ii, vi and iii.

## Coming home: V to I

:::margin
Which chord in a key pulls hardest towards home?
:::

V is one step clockwise from home. Moving from V back to I is one step anticlockwise, and it is the strongest resolution there is: play D and the ear expects G.

```mermaid
---
title: A I–vi–IV–V loop in G, and the pull back home
---
sequenceDiagram
    participant G as G (I)
    participant Em as Em (vi)
    participant C as C (IV)
    participant D as D (V)
    G->>Em: shares two notes
    Em->>C: shares two notes
    C->>D: one step clockwise
    Note over D: tension
    D-->>G: resolves home
```

==Most pop songs use only the slice: I, IV, V and vi.== Once you can find the slice for a key, you can play along with most of them.

## Hands on

**Goal:** Play the I–vi–IV–V loop in G, then move it to D using only the circle.

### 1. Learn the three minors

![Em, Am and Bm. Numbers are fingers; the long bar is a barre across the 2nd fret.|330](chords-em-am-bm.png)

- Em and Am are open chords. Bm is your first barre: the index finger lies flat across five strings.
- If Bm buzzes, roll the index finger slightly onto its bony edge.

### 2. Play the loop in G

```tab title="loop-in-g.tab"
     G       Em      C       D
e|---3-------0-------0-------2---|
B|---0-------0-------1-------3---|
G|---0-------0-------0-------2---|
D|---0-------2-------2-------0---|
A|---2-------2-------3-------x---|
E|---3-------0-------x-------x---|
```

- One bar each, four strums to a bar, at 70 bpm.

### 3. Move the loop to D

- Find D on the circle. Its slice runs from G to A, with Em, Bm and F♯m inside.
- The loop becomes D, Bm, G, A: the same shape on the circle, new chords.

### 4. Hear the pull

- Play the loop in D and stop on A. Notice how unfinished it sounds.
- Then play D. That is V to I.

## Knowledge check

1. Which three major chords make up the key of A?

> [!check]- Answer
> D, A and E: A with its neighbours on either side.

2. Why is a fifth close to 3 : 2, but not exactly?

> [!check]- Answer
> Equal temperament makes every semitone $2^{1/12}$, so a fifth is $2^{7/12} \approx 1.4983$, a hair under 1.5. That keeps twelve fifths equal to seven octaves.

3. In the key of C, what is the vi chord?

> [!check]- Answer
> Am, the minor inside C on the inner ring.

> [!summary]
> Each step clockwise is a fifth up. A key is a slice of three neighbours and the minors inside them: I in the middle, IV to the left, V to the right. V to I is the strongest move home, and I, vi, IV, V covers most songs.
