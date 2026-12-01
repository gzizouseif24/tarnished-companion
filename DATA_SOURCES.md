# Data Sources and Policy

## Current release

The starter records are a deliberately small hand-curated subset of widely documented encounters, rewards, quest outlines, and items. They are included to validate product workflows, not to represent complete reference coverage.

No external imagery, map tiles, or third-party data dumps are redistributed in v0.1. This avoids implying reuse rights that have not been established.

## Ingestion acceptance checklist

Every future source must be reviewed for license, redistribution rights, attribution requirements, game-version applicability, Shadow of the Erdtree coverage, maintenance activity, and factual accuracy. The pipeline must preserve source URL, retrieval date, source record ID, and confidence/verification state.

## Pipeline contract

1. Fetch only permitted data.
2. Retain raw snapshots outside the application bundle.
3. Normalize and deduplicate.
4. Assign stable IDs without name-only identity assumptions.
5. Resolve relationships and distinguish repeated encounters.
6. Validate required fields and numeric bounds.
7. Emit missing-field and conflict reports.
8. Produce a versioned dataset plus provenance manifest.

Map coordinates and exact numerical formulas require independent verification. “Unavailable” is an acceptable product state; invented precision is not.
