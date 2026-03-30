# CSV Export Behavior (Phase 5)

## Supported exports
- monthly billing summary
- monthly tax summary
- aging report
- customer summary

## Output location
Exports are written to app-managed storage under:
- `<app_data_dir>/exports/`

## Naming
- `report-<kind>-<year>-<timestamp>.csv`

## Data formatting
- CSV stores numeric money as integer cents to preserve exactness.
- UI continues to render human-readable currency formatting separately.
