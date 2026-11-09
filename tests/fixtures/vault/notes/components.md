---
date: 2026-11-02
subtitle: Every element mdpdf sets, beside the Markdown that produces it
author: Rv
---
# Obsidian components

## Main section

### Subsection

#### Label level

##### Fifth level

###### Sixth level

The slowest task read 9.1 GB of shuffle data, **forty times** the median, while *nothing else* on the node was ***busy***. ~~Executor memory~~ was not the cause; ==the partition was==. The fix touched `spark.sql.adaptive` only and took $S = n_{max}/\bar n$ from 76 to 3. Background is in [[Adaptive Query Execution]] #spark, and every threshold is in the [tuning guide](https://spark.apache.org/docs/latest/sql-performance-tuning.html)[^2], with defaults for 3.5.%%a comment%% Hidden ^block-1

[^2]: Ordinary footnotes and link footnotes share one numbering.

## Lists and tasks

- Shuffle read size
    - per task, from the task table
    - per stage, from the summary
- Spill to disk

1. Measure the ratio
2. Try the cheapest fix
    1. AQE skew join
    2. broadcast
3. Measure again

- [x] Ratio measured on a 1% sample
- [ ] Fix applied
    - [x] AQE skew join enabled

> A stage is only as fast as its slowest task. Every tuning guide says so, and every incident review finds it out again.
>
> > Nested quotes add a rule.

## Blocks

![[Spark shuffle basics#Exchange]]

![[Missing note]]

```python title="skew.py"
def skew_ratio(sizes):
    # largest partition over the mean
    return max(sizes) / (sum(sizes) / len(sizes))
```

```pyspark title="skew_report.py"
def skew_report(df, key, partitions=200):
    sizes = df.repartition(partitions, key).groupBy(F.spark_partition_id().alias("pid")).count()
    a = 1
    b = 2
    c = 3
    d = 4
    e = 5
    f = 6
    g = 7
    h = 8
    i = 9
    j = 10
    k = 11
    return sizes
```

```
plain block, no strip
```

| Partition | Rows | Share | Spill |
| --- | ---: | ---: | ---: |
| **117** | 9,120,400 | 38.0% | 9.1 GB |
| **116** | 118,900 | 0.5% | 0 |
| Median | 119,050 | 0.5% | 0 |

$$S = \frac{\max_i n_i}{\bar n}$$

![Task table in the Spark UI, sorted by shuffle read size.|320](spark-ui.png)

![[spark-ui.png|200]]

![[recording.mp3]]

## Callouts

> [!note]
> AQE needs Spark 3.0 or later. Splitting skewed join partitions needs 3.2.

> [!question] Is the key really hot?
> Group by the key and sort by count before you change any configuration.

> [!bug]
> `spark_partition_id()` reports the input partition if it runs before the repartition.

> [!error]
> Salting changes results for aggregates that can't be combined, such as exact `percentile`s.

> [!faq]- Why does AQE skip broadcast joins?
> Hidden when folded.

> [!example]
> Run the report on March orders first; it's the month with the worst skew.
> > [!info]
> > March includes the spring sale, when one reseller places a third of all orders.

:::margin
In the default layout a margin note sets as a quiet aside.
:::

---

Final paragraph after the rule.
