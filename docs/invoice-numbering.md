# Invoice Numbering Rules

Format: `NP-YY-TYPE-####`

- `NP` fixed prefix
- `YY` last two digits of invoice year
- `TYPE` one of `IMS` or `SKS`
- `####` global yearly sequence beginning at `0100`

## Sequence behavior
- Sequence is global per year, not per customer and not per software type.
- Sequence resets each Jan 1.
- Number assigned when invoice is first created/saved, even in Draft.
- Assigned invoice numbers never change.

## Code location
- `src/lib/domain/invoiceNumberService.ts`
- `src/lib/db/migrations/0001_initial_schema.sql` (`yearly_sequences`, invoice identity columns)
