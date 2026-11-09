---
type: default
subtitle: Why one task runs for forty minutes while the other 199 finish in seconds
locator: Spark / Performance
series: Data Engineering Notes
---
# Partition skew in Spark

A Spark stage is only as fast as its slowest task. When one key owns a large share of the rows, the shuffle sends all of them to the same partition, and one executor does the work the cluster was meant to share. This note collects how I spot skew, how I measure it, and the three fixes I reach for, in the order I try them.

> [!note]
> Everything here assumes Spark 3.4 or later with Adaptive Query Execution switched on. On older versions, skip straight to salting.

## How skew shows up

The first sign is usually the progress bar: 199 of 200 tasks done and one still running. ==The task that's left isn't slow because its machine is slow==; it is slow because it was handed far more data than its neighbours.

### In the Spark UI

- Sort the stage's task table by **Shuffle Read Size**, not by duration. Duration also catches GC pauses and slow nodes.
- Compare the max to the median in the summary metrics. A ratio above 5 is worth a look; above 20 is skew.
- Check **Spill (Disk)**. A skewed task almost always spills, because its partition no longer fits in execution memory.

![Rows per shuffle partition after `groupBy("customer_id")` on the March orders table. One partition holds 38% of all rows.](partition-skew.png)

### Measuring it

I track one number, the skew ratio: the largest partition divided by the mean partition. It turns "that task looks slow" into something I can compare before and after a fix.

$$S = \frac{\max_i n_i}{\bar{n}}$$

where $n_i$ is the row count of partition $i$ and $\bar{n}$ the mean over all partitions. A perfectly balanced shuffle has $S = 1$. The orders table in Fig. 1 sits at $S = 76$.

```pyspark title="skew_report.py"
from pyspark.sql import functions as F

def skew_ratio(df, key, partitions=200):
    sizes = (df.repartition(partitions, key)
               .groupBy(F.spark_partition_id().alias("pid"))
               .count())
    row = sizes.agg(F.max("count").alias("max"),
                    F.avg("count").alias("mean")).first()
    return row["max"] / row["mean"]
```

Run it on a sample first. On the full table it triggers the same shuffle you are trying to diagnose.

> [!warning]
> `spark_partition_id()` reports the partitioning at the moment it runs. Call it after the repartition, or every row reports the partition it was read from.

## Three fixes, in order

Each fix costs more than the one before it, so I try them in this order and stop at the first one that brings $S$ under 5.

| Fix | Applies to | Cost | Change |
| --- | --- | --- | --- |
| **AQE skew join** | sort-merge joins | none | 3 config keys |
| **Broadcast** | small side < 100 MB | executor memory | 1 hint |
| **Salting** | aggregations, joins | 1 extra shuffle | query rewrite |

### 1. Let AQE split the partition

Adaptive Query Execution can spot a skewed partition at runtime and split it into several smaller tasks. It only does this for sort-merge joins, and only when the partition is both five times the median and larger than 256 MB.[^1]

```conf title="spark-defaults.conf"
spark.sql.adaptive.enabled                                   true
spark.sql.adaptive.skewJoin.enabled                          true
spark.sql.adaptive.skewJoin.skewedPartitionFactor            5
spark.sql.adaptive.skewJoin.skewedPartitionThresholdInBytes  256m
```

### 2. Broadcast the small side

If the other side of the join is small, skip the shuffle altogether. A broadcast join copies the small table to every executor, so the hot key never has to move. ==This is the cheapest fix when it applies==, and it applies more often than you'd expect: dimension tables are usually small.

```
orders.join(F.broadcast(customers), "customer_id")
```

### 3. Salt the hot key

Salting appends a random number to the key, so one hot key becomes sixteen smaller ones. You then aggregate twice: first on the salted key, which spreads the work, then on the original key, which combines the partial results.

```mermaid
---
title: Two-pass aggregation with a salted key. The first shuffle spreads the hot key over sixteen partitions; the second combines at most sixteen rows per key.
---
flowchart LR
    O[orders<br>24 M rows] -->|salt| S[salted<br>key + 0–15] -->|shuffle 1| P[partial<br>≤ 16 per key] -->|shuffle 2| T[totals<br>1 per key]:::accent
```

```pyspark title="salted_totals.py"
SALT = 16  # pieces per hot key

salted = orders.withColumn("salt", (F.rand() * SALT).cast("int"))

partial = (salted.groupBy("customer_id", "salt")
                 .agg(F.sum("amount").alias("amount")))

totals = (partial.groupBy("customer_id")
                 .agg(F.sum("amount").alias("amount")))
```

> [!tip] Pick the salt from the data
> Sixteen is a guess. Divide the hot key's row count by the median partition size and round up; that's how many pieces it needs to look like everyone else.

> [!danger]
> Two-pass salting only works for aggregates you can combine. `sum`, `count`, `min` and `max` survive it. `avg` does not unless you carry sum and count separately, and exact percentiles do not survive at all.

## Before shipping a fix

- [x] Skew ratio measured on a 1% sample
- [x] AQE skew join enabled in the job config
- [ ] Broadcast threshold checked against the size of `customers`
- [ ] Salted totals compared with unsalted totals on one day of data
- [ ] Stage re-run, slowest task within 3× the median

## Related

[[Spark shuffle basics]], [[Adaptive Query Execution]], and [[Join strategies in Spark SQL]].

[^1]: Both thresholds are configurable; the defaults quoted here are from Spark 3.5. Joins with a broadcast side are never split, because they have no skewed shuffle to split.
