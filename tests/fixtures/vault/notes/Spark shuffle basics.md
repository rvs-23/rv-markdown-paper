# Spark shuffle basics

## Exchange

An exchange is the boundary between two stages. Every row is hashed on the shuffle key and written to the partition that hash selects, so rows with the same key always meet on the same executor.

### Why it costs

Rows cross the network.

## Stages

Not embedded.
