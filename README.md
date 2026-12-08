# ERC Precursoras Updater

Client-side Next.js web app for updating the CAC **ERC Precursoras** Excel workbook from the **Reporte de Motivo** CSV export, outputting:
1. Updated `.xlsx` (`ESTRUCTURA_CARGUE_ERC`, 121 official CAC columns — helper column `F` removed)
2. Delimited `.txt` (CSV with `.txt` extension and selectable delimiter)
3. Auxiliary `_MANIFEST_LOG.txt` with per-patient audit trail and `NOVIT` warnings

## Privacy

All file parsing, merging, and generation runs **100% in the browser**. No patient data is uploaded to any server.

## Run Locally / Deploy to Vercel

```bash
npm install
npm run dev
```

For Vercel, connect the repository with **Root Directory** set to `Coding` and deploy directly (no environment variables required).
