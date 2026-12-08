import * as XLSX from "xlsx";
import {
  CAC_HEADERS,
  CAC_SHEET_NAME,
  DANE_MUNICIPALITY_MAP,
  DM_CODES,
  HTA_CODES,
  ProcessingConfig,
  VITALS_LABS_END_IDX,
  VITALS_LABS_START_IDX,
  getStaticDefault,
} from "./cac-schema";
import { CsvConsultation } from "./csv-parser";

export type PatientActionStatus =
  | "UPDATED"
  | "APPENDED"
  | "PRESERVED"
  | "SKIPPED_INELIGIBLE";

export interface ManifestEntry {
  documento: string;
  nombre: string;
  status: PatientActionStatus;
  hasVitalsWarning: boolean;
  details: string[];
}

export interface ProcessResult {
  headers: readonly string[];
  rows: string[][];
  xlsxBuffer: ArrayBuffer;
  txtContent: string;
  manifestText: string;
  baseFilename: string;
  stats: {
    excelInputRows: number;
    csvTotalRows: number;
    csvUniquePatients: number;
    updatedCount: number;
    appendedCount: number;
    preservedCount: number;
    skippedIneligibleCount: number;
    novitWarningsCount: number;
    totalOutputRows: number;
  };
  manifestEntries: ManifestEntry[];
}

/** Converts Excel serial date (1900 date system) or string to YYYY-MM-DD. */
function normalizeExcelDate(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    // Excel 1900 leap year bug adjustment: epoch is 1899-12-30 UTC
    const utcMs = Date.UTC(1899, 11, 30) + Math.floor(raw) * 86400000;
    const d = new Date(utcMs);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(d.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(raw).trim();
}

/** Parses DD/MM/YYYY HH:mm or YYYY-MM-DD into timestamp for sorting. */
function parseConsultationTimestamp(fechaInicio: string): number {
  const m = fechaInicio.match(
    /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/
  );
  if (m) {
    return Date.UTC(
      Number(m[3]),
      Number(m[2]) - 1,
      Number(m[1]),
      Number(m[4] ?? 0),
      Number(m[5] ?? 0)
    );
  }
  const iso = Date.parse(fechaInicio);
  return Number.isNaN(iso) ? 0 : iso;
}

/** Extracts Peso, Talla, TAS, TAD if present in free-text clinical notes. */
function extractVitalsFromText(c: CsvConsultation): {
  peso?: string;
  talla?: string;
  tas?: string;
  tad?: string;
} {
  const blob = `${c.enfermedadActual}\n${c.estadoSalud}\n${c.resultadosExamenes}`;
  const out: { peso?: string; talla?: string; tas?: string; tad?: string } = {};

  const taMatch = blob.match(
    /\b(?:TA|PA|TENSI[ÓO]N ARTERIAL)\s*[:=]?\s*(\d{2,3})\s*\/\s*(\d{2,3})/i
  );
  if (taMatch) {
    out.tas = taMatch[1];
    out.tad = taMatch[2];
  }

  const pesoMatch = blob.match(/\bPESO\s*[:=]?\s*(\d{2,3}(?:[.,]\d+)?)\s*(?:KG)?/i);
  if (pesoMatch) {
    out.peso = pesoMatch[1].replace(",", ".");
  }

  const tallaMatch = blob.match(/\bTALLA\s*[:=]?\s*(\d{2,3})\s*(?:CM)?/i);
  if (tallaMatch) {
    out.talla = tallaMatch[1];
  }

  return out;
}

/** Formats phone number to exactly 10 digits, padding trailing zeroes if short. */
function formatPhone10Digits(rawPhone: string): string {
  const firstSegment = rawPhone.split(/[-/]/)[0] ?? "";
  let digits = firstSegment.replace(/\D/g, "");
  if (!digits) {
    digits = rawPhone.replace(/\D/g, "");
  }
  if (digits.length > 10) {
    return digits.slice(0, 10);
  }
  return digits.padEnd(10, "0");
}

function mapRegimen(rips: string, erp: string): string {
  const r = rips.toUpperCase();
  if (r.includes("CONTRIBUTIVO")) return "C";
  if (r.includes("SUBSIDIADO")) return "S";
  const e = erp.toUpperCase();
  if (e.includes("CONTRIBUTIVO")) return "C";
  if (e.includes("SUBSIDIADO")) return "S";
  return "";
}

function mapEpsCode(erp: string): string {
  const e = erp.toUpperCase();
  if (e.includes("EPS002") || e.includes("EPSS02") || e.includes("SALUD TOTAL")) {
    return "EPS002";
  }
  const codeMatch = e.match(/\b(EPS[S]?\d{3})\b/);
  return codeMatch ? codeMatch[1] : "";
}

function checkDiagnosisEligibility(consultations: CsvConsultation[]): {
  hasHta: boolean;
  hasDm: boolean;
  eligible: boolean;
} {
  const allDx = consultations
    .map((c) => `${c.dxPrincipal} ${c.dxSecundarios}`.toUpperCase())
    .join(" ");

  const hasHta = HTA_CODES.some((code) => allDx.includes(code));
  const hasDm = DM_CODES.some((code) => allDx.includes(code));
  return { hasHta, hasDm, eligible: hasHta || hasDm };
}

function formatCutoffForFilename(fechaCorte: string): string {
  const m = fechaCorte.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}${m[2]}${m[1]}`;
  return fechaCorte.replace(/\D/g, "");
}

function escapeDelimitedCell(value: string, delimiter: string): string {
  if (
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function processErcFiles(
  xlsxBuffer: ArrayBuffer,
  consultations: CsvConsultation[],
  config: ProcessingConfig
): ProcessResult {
  const workbook = XLSX.read(xlsxBuffer, { type: "array", cellDates: false });
  const sheetName = workbook.SheetNames.includes(CAC_SHEET_NAME)
    ? CAC_SHEET_NAME
    : workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    defval: "",
    raw: true,
  });

  if (rawMatrix.length === 0) {
    throw new Error("El archivo Excel está vacío.");
  }

  // Detect and remove helper column F (empty header between Campo 5 and Campo 6)
  const rawHeaders = rawMatrix[0].map((h) => String(h ?? "").trim());
  const removeColF =
    rawHeaders.length >= 7 &&
    rawHeaders[5] === "" &&
    rawHeaders[4].startsWith("Campo 5") &&
    rawHeaders[6].startsWith("Campo 6");

  const dateColIndices = new Set<number>([
    6, 14, 16, 18, 21, 29, 31, 33, 35, 37, 39, 41, 43, 49, 53, 54, 64, 65, 83,
    91, 92, 93, 94, 95, 96, 97, 109, 110, 118, 120,
  ]);

  const existingRows: string[][] = [];
  const existingByDoc = new Map<string, number>();

  for (let r = 1; r < rawMatrix.length; r++) {
    const rawRow = rawMatrix[r];
    if (!rawRow || rawRow.every((cell) => String(cell ?? "").trim() === "")) {
      continue;
    }

    const cleanRow: string[] = [];
    for (let c = 0; c < rawRow.length; c++) {
      if (removeColF && c === 5) continue;
      const targetIdx = cleanRow.length;
      if (targetIdx >= CAC_HEADERS.length) break;

      const rawVal = rawRow[c];
      const strVal = dateColIndices.has(targetIdx)
        ? normalizeExcelDate(rawVal)
        : String(rawVal ?? "").trim();
      cleanRow.push(strVal);
    }

    while (cleanRow.length < CAC_HEADERS.length) {
      cleanRow.push("");
    }

    const doc = cleanRow[5].trim();
    if (doc) {
      existingByDoc.set(doc, existingRows.length);
      existingRows.push(cleanRow);
    }
  }

  // Group CSV consultations by Documento
  const csvByDoc = new Map<string, CsvConsultation[]>();
  for (const c of consultations) {
    const list = csvByDoc.get(c.documento) ?? [];
    list.push(c);
    csvByDoc.set(c.documento, list);
  }

  const manifestEntries: ManifestEntry[] = [];
  const touchedDocs = new Set<string>();
  let updatedCount = 0;
  let appendedCount = 0;
  let preservedCount = 0;
  let skippedIneligibleCount = 0;
  let novitWarningsCount = 0;

  for (const [doc, patientConsults] of csvByDoc.entries()) {
    const { hasHta, hasDm, eligible } =
      checkDiagnosisEligibility(patientConsults);

    // Pick most recent consultation that has vitals (Campo 23-26), else most recent overall
    const sorted = [...patientConsults].sort(
      (a, b) =>
        parseConsultationTimestamp(b.fechaInicio) -
        parseConsultationTimestamp(a.fechaInicio)
    );
    const withVitals = sorted.find((c) => {
      const v = extractVitalsFromText(c);
      return Boolean(v.peso || v.talla || v.tas || v.tad);
    });
    const chosen = withVitals ?? sorted[0];
    const vitals = extractVitalsFromText(chosen);

    const fullName = [
      chosen.primerNombre,
      chosen.segundoNombre,
      chosen.primerApellido,
      chosen.segundoApellido,
    ]
      .filter(Boolean)
      .join(" ")
      .toUpperCase();

    if (!eligible) {
      skippedIneligibleCount++;
      if (existingByDoc.has(doc)) {
        touchedDocs.add(doc);
        preservedCount++;
        const row = existingRows[existingByDoc.get(doc)!];
        row[120] = config.fechaCorte; // Update Fecha de Corte
        manifestEntries.push({
          documento: doc,
          nombre: fullName,
          status: "PRESERVED",
          hasVitalsWarning: false,
          details: [
            "Paciente ya existente en Excel; consulta CSV sin códigos elegibles HTA/DM. Se conservan datos previos.",
          ],
        });
      } else {
        manifestEntries.push({
          documento: doc,
          nombre: fullName,
          status: "SKIPPED_INELIGIBLE",
          hasVitalsWarning: false,
          details: [
            "No cumple criterios CIE-10 de Hipertensión (I10X) ni Diabetes Mellitus.",
          ],
        });
      }
      continue;
    }

    const isExisting = existingByDoc.has(doc);
    touchedDocs.add(doc);

    const row: string[] = isExisting
      ? [...existingRows[existingByDoc.get(doc)!]]
      : new Array(CAC_HEADERS.length).fill("");

    const details: string[] = [];
    const setIfCsvPresent = (
      colIdx: number,
      newVal: string,
      label: string
    ) => {
      const trimmed = newVal.trim();
      if (trimmed) {
        if (isExisting && row[colIdx] !== trimmed) {
          details.push(`${label}: "${row[colIdx]}" → "${trimmed}"`);
        }
        row[colIdx] = trimmed;
      } else if (!row[colIdx]) {
        row[colIdx] = getStaticDefault(colIdx, config);
      }
    };

    // Demographics (Campo 1 - Campo 14)
    setIfCsvPresent(0, chosen.primerNombre.toUpperCase(), "Campo 1");
    setIfCsvPresent(
      1,
      chosen.segundoNombre ? chosen.segundoNombre.toUpperCase() : "NONE",
      "Campo 2"
    );
    setIfCsvPresent(2, chosen.primerApellido.toUpperCase(), "Campo 3");
    setIfCsvPresent(
      3,
      chosen.segundoApellido ? chosen.segundoApellido.toUpperCase() : "NOAP",
      "Campo 4"
    );
    setIfCsvPresent(4, chosen.tipoDocumento.toUpperCase(), "Campo 5");
    row[5] = doc; // Campo 6
    setIfCsvPresent(6, chosen.fechaNacimiento, "Campo 7");
    setIfCsvPresent(7, chosen.sexo.toUpperCase(), "Campo 8");

    const regimen = mapRegimen(chosen.tipoUsuarioRips, chosen.erp);
    if (regimen) setIfCsvPresent(8, regimen, "Campo 9");

    const eps = mapEpsCode(chosen.erp);
    if (eps) setIfCsvPresent(9, eps, "Campo 10");

    const munCode =
      DANE_MUNICIPALITY_MAP[chosen.ciudad.trim().toUpperCase()] ?? "";
    if (munCode) setIfCsvPresent(12, munCode, "Campo 13");

    if (chosen.telefono) {
      setIfCsvPresent(13, formatPhone10Digits(chosen.telefono), "Campo 14");
    } else if (!row[13]) {
      row[13] = "0000000000";
    }

    // Chronic Diagnoses (never erase existing "1")
    const prevHta = row[17];
    if (prevHta === "1" || hasHta) {
      if (isExisting && prevHta !== "1" && hasHta) {
        details.push('Campo 18 (HTA): "2" → "1"');
      }
      row[17] = "1";
    } else if (!row[17]) {
      row[17] = "2";
    }

    const prevDm = row[20];
    if (prevDm === "1" || hasDm) {
      if (isExisting && prevDm !== "1" && hasDm) {
        details.push('Campo 20 (DM): "2" → "1"');
      }
      row[20] = "1";
    } else if (!row[20]) {
      row[20] = "2";
    }

    // Vitals extracted if available (Campo 23-26 -> indices 24-27)
    if (vitals.peso) setIfCsvPresent(24, vitals.peso, "Campo 23 Peso");
    if (vitals.talla) setIfCsvPresent(25, vitals.talla, "Campo 24 Talla");
    if (vitals.tas) setIfCsvPresent(26, vitals.tas, "Campo 25 TAS");
    if (vitals.tad) setIfCsvPresent(27, vitals.tad, "Campo 26 TAD");

    // Fill any remaining empty cells with defaults (preserving existing Excel values!)
    const novitCols: string[] = [];
    for (let c = 0; c < CAC_HEADERS.length; c++) {
      if (!row[c] || row[c].trim() === "") {
        const def = getStaticDefault(c, config);
        row[c] = def;
        if (
          c >= VITALS_LABS_START_IDX &&
          c <= VITALS_LABS_END_IDX &&
          def === "NOVIT"
        ) {
          const match = CAC_HEADERS[c].match(/^Campo\s+[\d.]+/);
          novitCols.push(match ? match[0] : `Col ${c + 1}`);
        }
      }
    }

    // Always update Fecha de Corte (Campo 82)
    row[120] = config.fechaCorte;

    const hasVitalsWarning = novitCols.length > 0;
    if (hasVitalsWarning) {
      novitWarningsCount++;
      details.push(
        `[ADVERTENCIA NOVIT] Sin datos en CSV/Excel para: ${novitCols.join(", ")}`
      );
    }

    if (isExisting) {
      existingRows[existingByDoc.get(doc)!] = row;
      updatedCount++;
      manifestEntries.push({
        documento: doc,
        nombre: fullName,
        status: "UPDATED",
        hasVitalsWarning,
        details:
          details.length > 0
            ? details
            : ["Verificado en CSV; sin cambios respecto al Excel previo."],
      });
    } else {
      existingRows.push(row);
      existingByDoc.set(doc, existingRows.length - 1);
      appendedCount++;
      manifestEntries.push({
        documento: doc,
        nombre: fullName,
        status: "APPENDED",
        hasVitalsWarning,
        details: [
          `Nuevo paciente agregado (${hasHta ? "HTA" : ""}${hasHta && hasDm ? "+" : ""}${hasDm ? "DM" : ""}).`,
          ...details,
        ],
      });
    }
  }

  // Existing Excel patients not present in this month's CSV
  for (let i = 0; i < existingRows.length; i++) {
    const row = existingRows[i];
    const doc = row[5];
    if (!touchedDocs.has(doc)) {
      row[120] = config.fechaCorte;
      preservedCount++;
      const fullName = [row[0], row[1], row[2], row[3]].join(" ");
      manifestEntries.push({
        documento: doc,
        nombre: fullName,
        status: "PRESERVED",
        hasVitalsWarning: false,
        details: [
          "Paciente no aparece en el CSV del periodo; fila conservada sin modificaciones.",
        ],
      });
    }
  }

  // Build Excel workbook
  const aoa: string[][] = [[...CAC_HEADERS], ...existingRows];
  const outSheet = XLSX.utils.aoa_to_sheet(aoa);
  const outWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(outWb, outSheet, CAC_SHEET_NAME);
  const outXlsxBuffer = XLSX.write(outWb, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer;

  // Build delimited .txt content
  const txtContent = aoa
    .map((r) =>
      r.map((cell) => escapeDelimitedCell(cell, config.txtDelimiter)).join(config.txtDelimiter)
    )
    .join("\r\n");

  const stats = {
    excelInputRows: rawMatrix.length - 1,
    csvTotalRows: consultations.length,
    csvUniquePatients: csvByDoc.size,
    updatedCount,
    appendedCount,
    preservedCount,
    skippedIneligibleCount,
    novitWarningsCount,
    totalOutputRows: existingRows.length,
  };

  const baseFilename = `${config.ipsCode}_${formatCutoffForFilename(config.fechaCorte)}_ERC_PRECURSORAS`;

  const manifestLines: string[] = [
    "======================================================================",
    "MANIFEST LOG - ACTUALIZACION ERC PRECURSORAS",
    `Fecha de generacion: ${new Date().toISOString()}`,
    `Archivo base salida: ${baseFilename}`,
    `Fecha de Corte (Campo 82): ${config.fechaCorte}`,
    "======================================================================",
    "",
    "RESUMEN DE PROCESAMIENTO:",
    `- Filas iniciales en Excel: ${stats.excelInputRows}`,
    `- Consultas en CSV: ${stats.csvTotalRows} (${stats.csvUniquePatients} pacientes unicos)`,
    `- Pacientes actualizados (UPDATED): ${stats.updatedCount}`,
    `- Pacientes nuevos agregados (APPENDED): ${stats.appendedCount}`,
    `- Pacientes conservados sin cambios (PRESERVED): ${stats.preservedCount}`,
    `- Pacientes CSV omitidos por no ser HTA/DM (SKIPPED): ${stats.skippedIneligibleCount}`,
    `- Advertencias por signos vitales/labs faltantes (NOVIT): ${stats.novitWarningsCount}`,
    `- Total filas en archivo final: ${stats.totalOutputRows}`,
    "",
    "DETALLE POR PACIENTE:",
    "----------------------------------------------------------------------",
    ...manifestEntries.map(
      (e) =>
        `[${e.status}]${e.hasVitalsWarning ? " [WARN: NOVIT]" : ""} Doc: ${e.documento} | ${e.nombre}\n  - ${e.details.join("\n  - ")}`
    ),
  ];

  return {
    headers: CAC_HEADERS,
    rows: existingRows,
    xlsxBuffer: outXlsxBuffer,
    txtContent,
    manifestText: manifestLines.join("\r\n"),
    baseFilename,
    stats,
    manifestEntries,
  };
}
