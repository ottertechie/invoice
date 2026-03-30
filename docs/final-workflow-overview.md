# Final Workflow Overview (Phase 5)

## Operational flow
1. Create/update invoice and line items.
2. Generate invoice PDF (or regenerate after edits).
3. Prepare email from invoice:
   - recipient from invoice billing email snapshot
   - subject/body from settings templates + variable interpolation
   - PDF opened for manual attachment fallback
4. Record invoice events (`pdf_generated`, `email_prepared`, etc.).
5. Review reporting summaries and export CSV outputs.
6. Continue regular backup cadence from settings/dashboard.
