---
type: default
subtitle: Diagrams that stress the renderer; Hindi and Kannada labels, subgraphs, blocks, long schedules, many slices and branches
locator: Fixtures / Mermaid
series: rv-md-paper tests
---
# Hostile diagrams

## Flow escapes

```mermaid
flowchart LR
  A["Tom & Jerry <say> &quot;hi&quot;"] -->|"a < b & c > d"| B["line one<br>line two<br/>line three"]
  B -->|"हिंदी लेबल"| C["ಕನ್ನಡ ಪಠ್ಯ"]
  C --> D["it's a 'quote' and \"double\""]
  D -.->|dotted & dashed| E{{"decision?"}}
  E ==>|thick| F[(database)]
  F --> G((circle))
```

## TB with subgraphs, classDef, linkStyle

```mermaid
flowchart TB
  subgraph ingest [Ingest layer]
    direction TB
    a1[Read raw files from the landing bucket every hour] --> a2[Validate schema]
  end
  subgraph transform [Transform]
    b1[Join with dimensions] --> b2[Aggregate by day]
  end
  subgraph serve [Serve]
    c1[(Warehouse)]
    c2[Dashboard]
  end
  a2 -->|valid rows| b1
  a2 -->|rejects| q[Quarantine]
  b2 --> c1 --> c2
  classDef hot fill:#f96,stroke:#333,stroke-width:3px,color:#fff
  classDef cool fill:#cde,stroke:#036
  class b2 hot
  class c2 cool
  linkStyle 0 stroke:#f00,stroke-width:3px
  linkStyle 3 stroke:#0a0,stroke-dasharray:5 5
  style serve fill:#eef,stroke:#99f
```

## LR 12 nodes

```mermaid
flowchart LR
  n1[Extract] --> n2[Clean] --> n3[Dedupe] --> n4[Enrich] --> n5[Join] --> n6[Aggregate]
  n6 --> n7[Rank] --> n8[Filter] --> n9[Format] --> n10[Publish] --> n11[Notify] --> n12[Archive]
```

## Sequence hostile

```mermaid
sequenceDiagram
  autonumber
  participant U as User & Co
  participant S as Server <api>
  participant D as Database
  U->>+S: POST /login "creds"
  loop every 5 s while pending
    S->>D: SELECT * FROM t WHERE a < 3
    D-->>S: rows
  end
  alt token valid
    S-->>U: 200 OK
  else invalid
    S-->>U: 401 Unauthorized
  end
  Note left of U: user waits<br>and waits
  Note right of D: हिंदी नोट
  rect rgb(220, 230, 255)
    U->>S: highlighted call crosses lifeline
    S->>D: second highlighted
  end
  S->>-U: done
  critical must happen
    U->>D: direct write
  option fallback
    U->>S: retry
  end
  par parallel A
    U->>S: ping
  and parallel B
    U->>D: ping
  end
```

## Emoji labels

```mermaid
flowchart LR
  A["🚀 launch day"] -->|"✅ two words"| B["🎉 party time"]
```

## Gantt, twelve weeks

```mermaid
gantt
  title Release plan
  dateFormat YYYY-MM-DD
  excludes weekends
  section Plan
  Requirements gathering with stakeholders :done, r1, 2026-01-05, 10d
  Design review :done, r2, after r1, 5d
  section Build
  Backend API :active, b1, after r2, 20d
  Frontend :b2, after r2, 25d
  Integration :crit, b3, after b1, 10d
  Load testing :b4, after b3, 5d
  section Ship
  Beta :milestone, m1, after b4, 0d
  Docs :d1, 2026-02-20, 15d
  Training :d2, after d1, 7d
  GA :milestone, m2, after d2, 0d
  Postmortem :p1, after m2, 3d
  Retro :p2, after p1, 2d
```

## Pie 10

```mermaid
pie title Ten slices
  "Alpha" : 30
  "Beta" : 20
  "Gamma" : 12
  "Delta" : 9
  "Epsilon" : 8
  "Zeta" : 7
  "Eta" : 5
  "Theta" : 4
  "Iota" : 3
  "Kappa & Co <x>" : 2
```

## Mindmap deep

```mermaid
mindmap
  root((Learning plan))
    Foundations
      Mathematics
        Linear algebra for machine learning practitioners
          Eigenvalues and eigenvectors in depth
        Probability
      Programming
        Python & NumPy
    Practice
      Projects
        Build a recommender from scratch with implicit feedback
      Kaggle
    हिंदी शाखा
      ಕನ್ನಡ ಎಲೆ
```

## Git 5 branches

```mermaid
gitGraph
  commit
  branch develop
  commit
  branch feature/a
  commit
  checkout develop
  branch feature/b
  commit
  commit
  checkout develop
  branch hotfix
  commit tag: "v1.0.1"
  checkout main
  merge hotfix
  branch release
  commit
  checkout feature/a
  commit
  checkout develop
  merge feature/a
  merge feature/b
  checkout release
  merge develop
  checkout main
  merge release tag: "v2.0"
```

## ER

```mermaid
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ LINE_ITEM : contains
  CUSTOMER {
    string name
    string email "unique & required"
  }
  ORDER {
    int id PK
    date created
  }
  PRODUCT ||--o{ LINE_ITEM : "is in"
```

## State

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Running : start & go
  Running --> Paused : pause
  Paused --> Running : resume
  Running --> Done : finish
  state Running {
    [*] --> Loading
    Loading --> Working
    Working --> [*]
  }
  note right of Paused : waits for input
  Done --> [*]
```
