---
type: lesson
locator: Lesson 12
series: Python in Practice
---
# Python 301: counting words in a 10 GB file

## Objective

Count word frequencies in a file far larger than memory, using every core, and understand why the result looks the way it does.

### Assumed

- You have written a word counter with a dictionary
- Generators, `with` blocks and `collections.Counter` are familiar
- Python 3.11 or later, on a machine with at least four cores

## Stream, don't load

:::margin
**Generator** A function that `yield`s values one at a time, keeping only its own state in memory.
:::

:::margin
How much memory does `f.read()` need for a 10 GB file?
:::

`f.read()` loads the whole file before you count a single word. Iterating over the file object yields one line at a time instead, so memory stays flat however large the file is. What still grows is the vocabulary: the counter holds one entry per distinct word, so memory is $O(V)$ rather than $O(N)$.

```python title="stream.py"
import re
from collections import Counter

WORD = re.compile(r"[^\W\d_]+(?:['’][^\W\d_]+)*")

def words(path):
    with open(path, encoding="utf-8") as f:
        for line in f:
            for w in WORD.findall(line):
                yield w.casefold()

counts = Counter(words("corpus.txt"))
```

> [!tip] casefold, not lower
> `casefold()` also folds characters such as the German ß to ss, so *Straße* and *STRASSE* count as one word.

## Split the work

:::margin
**Map-reduce** Count each chunk on its own (map), then add the counters together (reduce).
:::

One process reads and counts at the speed of one core. Split the file into byte ranges, count each range in its own worker, and add the counters at the end. `Counter` supports `+`, and addition doesn't care about order, so workers can finish in any order.

```mermaid
---
title: Map-reduce over byte ranges
---
flowchart LR
    F[corpus.txt] --> S[split into<br>byte ranges]
    S --> W1[worker 1]
    S --> W2[worker 2]
    S --> W3[worker n]
    W1 --> R[sum<br>counters]:::accent
    W2 --> R
    W3 --> R
    R --> T[top k]
```

> [!warning] Chunk boundaries split lines
> A byte range rarely ends on a newline. Each worker skips to the first line that starts inside its range and reads until the next line would start outside it, so every line is counted exactly once.

## Why every top ten looks alike

:::margin
**Zipf's law** A word's frequency is roughly inversely proportional to its rank.
:::

Rank the words by frequency and the counts fall away with striking regularity. In almost any large English text, the frequency at rank $r$ follows

$$f(r) \approx \frac{C}{r^{s}}, \qquad s \approx 1$$

so the second word appears about half as often as the first, and the tenth a tenth as often. That is why *the*, *of* and *and* top every list, and why the long tail of rare words is what fills your memory.

Sorting all $V$ distinct words to find the top $k$ costs $O(V \log V)$. Keeping a heap of the $k$ largest costs

$$O(V \log k)$$

which is what `Counter.most_common(k)` does under the hood.

| Approach | Memory | Passes | Cores |
| --- | --- | --- | --- |
| **read() + dict** | $O(N)$ | 1 | 1 |
| **stream + Counter** | $O(V)$ | 1 | 1 |
| **map-reduce** | $O(V)$ per worker | 1 | all |

## Hands on

**Goal:** Count a 10 GB corpus on all cores and print the top ten.

### 1. Find chunk boundaries

```python title="chunks.py"
import os

def chunks(path, n):
    size = os.path.getsize(path)
    step = size // n
    ends = [(i + 1) * step for i in range(n - 1)] + [size]
    return list(zip([0] + ends[:-1], ends))
```

### 2. Count one chunk

```python title="count.py"
def count_range(args):
    path, start, end = args
    c = Counter()
    with open(path, "rb") as f:
        if start:
            f.seek(start - 1)
            f.readline()  # move to the next line start
        while f.tell() < end:
            line = f.readline()
            if not line:
                break
            s = line.decode("utf-8", "replace")
            c.update(w.casefold() for w in WORD.findall(s))
    return c
```

### 3. Run the workers

```python title="main.py"
from multiprocessing import Pool

if __name__ == "__main__":
    jobs = [("corpus.txt", a, b)
            for a, b in chunks("corpus.txt", os.cpu_count())]
    with Pool() as pool:
        total = sum(pool.imap_unordered(count_range, jobs),
                    Counter())
    for word, n in total.most_common(10):
        print(f"{word:<10}{n:>12,}")
```

- `imap_unordered` hands back each counter as soon as its worker finishes.
- On macOS and Windows the `__main__` guard is required: each worker re-imports the script.

### 4. Check the result

- Run the single-process version on a 100 MB sample and compare the two counters with `==`. They must match exactly.
- Plot count against rank on log–log axes. A straight line with a slope near $-1$ is Zipf's law.

![Count against rank for the 10 GB corpus, on log–log axes. The dashed line has slope −1; the top ten are in colour.|360](zipf.png)

## Knowledge check

1. Why iterate over the file instead of calling `f.read()`?

> [!check]- Answer
> Iteration yields one line at a time, so memory doesn't grow with the file. Only the vocabulary, $O(V)$, stays in memory.

2. Why can the workers return their counters in any order?

> [!check]- Answer
> Adding counters is associative and commutative, so the total is the same whatever order they are summed in.

3. A chunk starts exactly at the beginning of a line. Why seek to `start - 1` before skipping?

> [!check]- Answer
> Seeking to `start` and skipping would throw away a whole line that belongs to this chunk. Starting one byte earlier skips only the newline.

4. Why doesn't `most_common(10)` sort the whole vocabulary?

> [!check]- Answer
> It keeps a heap of the ten largest, which costs $O(V \log 10)$ instead of $O(V \log V)$.

> [!summary]
> Stream the file so memory tracks the vocabulary, not the file. Split it into byte ranges that respect line boundaries, count each in its own process, and sum the counters. Zipf's law explains why the top of every list looks the same, and a heap finds it in $O(V \log k)$.
