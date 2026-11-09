---
type: default
subtitle: Every Mermaid diagram type the renderer styles, using the examples from the design's component pages
locator: Fixtures / Mermaid
series: rv-md-paper tests
---
# Mermaid diagrams

## Flowchart

```mermaid
---
title: Two-pass aggregation with a salted key.
---
flowchart LR
  A[orders<br>24 M rows] -->|shuffle 1| B[partial<br>≤ 16 per key]
  B -->|shuffle 2| C[totals<br>1 per key]:::accent
```

## Sequence

```mermaid
---
title: "One stage, two executors: the skewed task reports back forty minutes late."
---
sequenceDiagram
  Driver->>Exec 1: launch task 116
  Driver->>Exec 7: launch task 117
  Exec 1-->>Driver: done · 4 s
  Note over Exec 7: spills 9.1 GB
  Exec 7-->>Driver: done · 41 min
```

## Class

```mermaid
---
title: The report owns one stats record per partition.
---
classDiagram
  SkewReport "1" *-- "*" PartitionStats : measures
  class SkewReport {
    +df: DataFrame
    +key: str
    +ratio() float
    +hot_keys(n) list
  }
  class PartitionStats {
    +pid: int
    +rows: int
    +spill_bytes: int
    +share() float
  }
```

## Gantt

```mermaid
---
title: Fix plan for the March job; salting is on the critical path.
---
gantt
  dateFormat YYYY-MM-DD
  axisFormat %-d %b
  section Diagnose
  Measure skew    :done, m1, 2026-03-03, 1d
  Read task table :done, m2, 2026-03-03, 2d
  section Fix
  Enable AQE      :done, f1, 2026-03-05, 1d
  Broadcast       :active, f2, 2026-03-06, 2d
  Salt orders     :crit, f3, 2026-03-07, 3d
  section Verify
  Compare totals  :v1, 2026-03-08, 3d
```

## Pie

```mermaid
---
title: Where task 117’s forty-one minutes went.
---
pie
  "Spill to disk" : 45
  "Shuffle read" : 30
  "Compute" : 17
  "Garbage collection" : 8
```

## Timeline

```mermaid
---
title: The incident on 4 March.
---
timeline
  09#58;00 : Job starts on 200 partitions
  09#58;04 : 199 of 200 tasks done
  09#58;45 : Task 117 finishes after spilling 9.1 GB
  10#58;30 : Re-run with AQE in 6 minutes
```

## Mindmap

```mermaid
---
title: The note at a glance.
---
mindmap
  root[Partition skew]
    Symptoms
      one slow task
      spill on one node
    Measure
      max over mean
      task table
    Fixes
      AQE, broadcast
      salting
    Checks
      totals match
      max under 3×
```

## Git graph

```mermaid
---
title: Two fix branches merged back into main.
---
gitGraph
  commit id: "a1f3"
  commit id: "c27e"
  branch fix/aqe
  commit id: "b31c"
  commit id: "b44d"
  checkout main
  merge fix/aqe id: "e90b"
  branch fix/salt
  commit id: "d5a0"
  checkout main
  merge fix/salt id: "f412"
```
