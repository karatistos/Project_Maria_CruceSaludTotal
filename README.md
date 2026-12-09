# ERC Precursoras Updater

Client-side Next.js web app for updating the CAC **ERC Precursoras** Excel workbook from **Información Mensual** (`Reporte de Motivo`) and optional **Signos Vitales** CSV exports, validated against **SIGIRES 2.0 (Salud Total)** rules.

## Features

- **100% Browser-Based Privacy:** All parsing, merging, and file generation run locally in the browser—no patient data ever leaves the device.
- **Inputs:**
  1. Master `.xlsx` (`ESTRUCTURA_CARGUE_ERC`, automatically strips legacy helper column `F`).
  2. Primary `.csv` (`Información Mensual` — eligibility filter on `I10X` + 15 Diabetes CIE-10 codes, `RESULTADOS  DE EXÁMENES` check).
  3. Optional `.csv` (`Signos Vitales` — scrapes `AK` Peso, `AJ` Talla, `AO` TAS, `AP` TAD).
  4. **Modo solo Excel (sin CSV):** Toggle to re-export `.xlsx`, `.txt`, `.zip`, and Manifest Log from a manually corrected `.xlsx`.
- **Outputs:**
  1. Updated `.xlsx` (121 official CAC columns, preserving original styles, widths, and formats; flags `V18=2→1` cells in red for review and `"EXISTE"` in `Campo 27`).
  2. Tab-delimited `.txt` (no header row, no BOM, `CRLF`, `EXISTE`→`99`, ASCII-sanitized names).
  3. `.zip` archive containing the `.txt` at root (`DEFLATE`).
  4. `_MANIFEST_LOG.txt` with per-patient audit trail and `NOVIT` / `EXISTE` / `V18` warnings.

## Run Locally / Deploy to Vercel

```bash
npm install
npm run dev
```

Deployed on Vercel from `main` (Root Directory `./`, Framework `Next.js`).
