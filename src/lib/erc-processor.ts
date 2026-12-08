import ExcelJS from "exceljs";
import JSZip from "jszip";
import {
  CAC_HEADERS,
  CAC_SHEET_NAME,
  DANE_MUNICIPALITY_MAP,
  DM_CODES,
  HTA_CODES,
  ProcessingConfig,
  VITALS_ONLY_INDICES,
  getStaticDefault,
} from "./cac-schema";
import { CsvConsultation, VitalsCsvRecord } from "./csv-parser";

export type PatientActionStatus =
  | "UPDATED"
  | "APPENDED"
  | "PRESERVED"
  | "SKIPPED_INELIGIBLE"
  | "EXCEL_ONLY";

export interface ManifestEntry {
  documento: string;
  nombre: string;
  status: PatientActionStatus;
  hasVitalsWarning: boolean;
  hasExamenesWarning: boolean;
  details: string[];
}

export interface ProcessResult {
  headers: readonly string[];
  rows: string[][];
  xlsxBuffer: ArrayBuffer;
  txtContent: string;
  txtZipBuffer: ArrayBuffer;
  manifestText: string;
  baseFilename: string;
  stats: {
    excelInputRows: number;
    csvTotalRows: number;
    csvUniquePatients: number;
    vitalsCsvRows: number;
    updatedCount: number;
    appendedCount: number;
    preservedCount: number;
    skippedIneligibleCount: number;
    novitWarningsCount: number;
    existeWarningsCount: number;
    totalOutputRows: number;
  };
  manifestEntries: ManifestEntry[];
}

/** 0-based indices of date columns in CAC_HEADERS (121 columns). */
const DATE_COL_INDICES = new Set<number>([
  6, 14, 16, 18, 21, 29, 31, 33, 35, 37, 39, 41, 43, 49, 53, 54, 64, 65, 83, 91,
  92, 93, 94, 95, 96, 97, 109, 110, 118, 120,
]);

/** 0-based indices of columns that should remain strings (IDs, phone, codes, text). */
const STRING_ONLY_INDICES = new Set<number>([
  0, 1, 2, 3, 4, 5, 7, 8, 9, 12, 13, 15,
]);

function normalizeExcelCellValue(raw: ExcelJS.CellValue): string {
  if (raw === null || raw === undefined) return "";
  if (raw instanceof Date) {
    const yyyy = raw.getUTCFullYear();
    const mm = String(raw.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(raw.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }
  if (typeof raw === "object") {
    if ("result" in raw && raw.result !== undefined) {
      return normalizeExcelCellValue(raw.result as ExcelJS.CellValue);
    }
    if ("richText" in raw && Array.isArray(raw.richText)) {
      return raw.richText.map((t) => t.text).join("").trim();
    }
    if ("text" in raw && typeof raw.text === "string") {
      return raw.text.trim();
    }
  }
  return String(raw).trim();
}

/** Converts a normalized string back to ExcelJS native Date/number/string for writing. */
function toExcelCellValue(
  strVal: string,
  colIdx: number
): ExcelJS.CellValue {
  if (DATE_COL_INDICES.has(colIdx)) {
    const m = strVal.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) {
      const year = Number(m[1]);
      // Dates >= 1900-01-01 are stored as native Excel Dates; sentinels (1800/1845/1849) stay strings
      if (year >= 1900) {
        return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[3])));
      }
    }
    return strVal;
  }

  if (!STRING_ONLY_INDICES.has(colIdx) && /^-?\d+(?:\.\d+)?$/.test(strVal)) {
    const n = Number(strVal);
    if (Number.isSafeInteger(n) || !Number.isNaN(n)) {
      return n;
    }
  }

  return strVal;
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

  const pesoMatch = blob.match(
    /\bPESO\s*[:=]?\s*(\d{2,3}(?:[.,]\d+)?)\s*(?:KG)?/i
  );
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
  if (
    e.includes("EPS002") ||
    e.includes("EPSS02") ||
    e.includes("SALUD TOTAL")
  ) {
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

function cloneStyle(
  style: Partial<ExcelJS.Style> | undefined
): Partial<ExcelJS.Style> {
  if (!style) return {};
  return JSON.parse(JSON.stringify(style)) as Partial<ExcelJS.Style>;
}

/** Transliterates Ñ->N, strips accents, and removes non-letter characters. */
function sanitizeName(raw: string): string {
  if (!raw) return "";
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isValidPeso(val: string): boolean {
  const n = Number(val);
  return /^\d+(?:\.\d+)?$/.test(val.trim()) && n >= 2 && n <= 250;
}

function isValidTalla(val: string): boolean {
  const n = Number(val);
  return /^\d+(?:\.\d+)?$/.test(val.trim()) && n >= 40 && n <= 220;
}

function isValidTas(val: string): boolean {
  const n = Number(val);
  return /^\d+(?:\.\d+)?$/.test(val.trim()) && ((n >= 50 && n <= 300) || n === 999);
}

function isValidTad(val: string, tasVal?: string): boolean {
  const n = Number(val);
  if (!/^\d+(?:\.\d+)?$/.test(val.trim())) return false;
  if (n === 999) return true;
  if (n < 20 || n > 200) return false;
  if (tasVal) {
    const tas = Number(tasVal);
    if (!Number.isNaN(tas) && tas <= 300 && n >= tas) return false;
  }
  return true;
}

/** Normalizes a row for .txt CAC submission (e.g. EXISTE -> 99). */
function sanitizeRowForTxt(row: string[]): string[] {
  const out = [...row];
  if (out[28] === "EXISTE") {
    out[28] = "99";
    if (!out[29]) out[29] = "1800-01-01";
  }
  return out;
}

export async function processErcFiles(
  xlsxBuffer: ArrayBuffer,
  consultations: CsvConsultation[],
  config: ProcessingConfig,
  vitalsRecords: VitalsCsvRecord[] = []
): Promise<ProcessResult> {
  const srcWorkbook = new ExcelJS.Workbook();
  await srcWorkbook.xlsx.load(xlsxBuffer);

  const srcSheet =
    srcWorkbook.getWorksheet(CAC_SHEET_NAME) ?? srcWorkbook.worksheets[0];
  if (!srcSheet || srcSheet.rowCount === 0) {
    throw new Error("El archivo Excel está vacío.");
  }

  // Detect helper column F (col 6 in 1-based ExcelJS) if empty header between Campo 5 and Campo 6
  const h5 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(5).value);
  const h6 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(6).value);
  const h7 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(7).value);
  const hasHelperColF =
    h6 === "" && h5.startsWith("Campo 5") && h7.startsWith("Campo 6");

  // Map 0-based CAC index (0..120) -> 1-based source Excel column index
  const srcColForCacIdx = (cacIdx: number): number =>
    hasHelperColF && cacIdx >= 5 ? cacIdx + 2 : cacIdx + 1;

  const existingRows: string[][] = [];
  const existingByDoc = new Map<string, number>();

  for (let r = 2; r <= srcSheet.rowCount; r++) {
    const xlRow = srcSheet.getRow(r);
    const rowVals: string[] = [];
    let isBlank = true;

    for (let c = 0; c < CAC_HEADERS.length; c++) {
      const val = normalizeExcelCellValue(
        xlRow.getCell(srcColForCacIdx(c)).value
      );
      if (val !== "") isBlank = false;
      rowVals.push(val);
    }

    if (isBlank) continue;
    const doc = rowVals[5].trim();
    if (doc) {
      existingByDoc.set(doc, existingRows.length);
      existingRows.push(rowVals);
    }
  }

  const excelInputRows = existingRows.length;

  // Group CSV consultations by Documento
  const csvByDoc = new Map<string, CsvConsultation[]>();
  for (const c of consultations) {
    const list = csvByDoc.get(c.documento) ?? [];
    list.push(c);
    csvByDoc.set(c.documento, list);
  }

  // Group Signos Vitales CSV records by Documento, keeping most recent with vitals
  const vitalsByDoc = new Map<string, VitalsCsvRecord>();
  const vitalsGrouped = new Map<string, VitalsCsvRecord[]>();
  for (const v of vitalsRecords) {
    const list = vitalsGrouped.get(v.documento) ?? [];
    list.push(v);
    vitalsGrouped.set(v.documento, list);
  }
  for (const [doc, list] of vitalsGrouped.entries()) {
    const sortedV = [...list].sort(
      (a, b) =>
        parseConsultationTimestamp(b.fecha) - parseConsultationTimestamp(a.fecha)
    );
    const withAny = sortedV.find((v) =>
      Boolean(v.peso || v.talla || v.tas || v.tad)
    );
    vitalsByDoc.set(doc, withAny ?? sortedV[0]);
  }

  const manifestEntries: ManifestEntry[] = [];
  const touchedDocs = new Set<string>();
  const redV18RowIndices = new Set<number>();
  let updatedCount = 0;
  let appendedCount = 0;
  let preservedCount = 0;
  let skippedIneligibleCount = 0;
  let novitWarningsCount = 0;
  let existeWarningsCount = 0;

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
        row[120] = config.fechaCorte;
        manifestEntries.push({
          documento: doc,
          nombre: fullName,
          status: "PRESERVED",
          hasVitalsWarning: false,
          hasExamenesWarning: false,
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
          hasExamenesWarning: false,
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

    // Demographics (Campo 1 - Campo 14) with ASCII/letter name sanitization
    setIfCsvPresent(0, sanitizeName(chosen.primerNombre), "Campo 1");
    setIfCsvPresent(
      1,
      chosen.segundoNombre ? sanitizeName(chosen.segundoNombre) : row[1] || "NONE",
      "Campo 2"
    );
    setIfCsvPresent(2, sanitizeName(chosen.primerApellido), "Campo 3");
    setIfCsvPresent(
      3,
      chosen.segundoApellido ? sanitizeName(chosen.segundoApellido) : row[3] || "NOAP",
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

    // HTA (V18, V19, V19.1): if V18=2, force 1 + flag red in Excel for manual inspection
    const prevHta = row[17];
    let flagV18Red = false;
    if (prevHta === "1" || hasHta) {
      if (isExisting && prevHta !== "1" && hasHta) {
        details.push('Campo 18 (HTA): "2" → "1"');
      }
      row[17] = "1";
    } else {
      row[17] = "1";
      flagV18Red = true;
      details.push(
        '[ADVERTENCIA V18] Paciente sin HTA (V18=2); marcado como "1" con celda roja en Excel para revisión manual.'
      );
    }
    if (!row[18] || row[18] === "1845-01-01") {
      row[18] = config.fechaDxHtaDefault;
    }
    if (!row[19] || row[19] === "98") {
      row[19] = "1000";
    }

    // Diabetes (V20, V21, V21.1, V28, V28.1) consistency
    const prevDm = row[20];
    if (prevDm === "1" || hasDm) {
      if (isExisting && prevDm !== "1" && hasDm) {
        details.push('Campo 20 (DM): "2" → "1"');
      }
      row[20] = "1";
      if (!row[21] || row[21] === "1845-01-01") {
        row[21] = config.fechaDxHtaDefault;
      }
      if (!row[22] || row[22] === "98") {
        row[22] = "1000";
      }
      if (!row[30] || row[30] === "98") {
        row[30] = "99";
      }
      if (!row[31] || row[31] === "1845-01-01") {
        row[31] = "1800-01-01";
      }
    } else {
      row[20] = "2";
      row[21] = "1845-01-01";
      row[22] = "98";
      row[30] = "98";
      row[31] = "1845-01-01";
    }

    // Vitals: prefer Signos Vitales CSV (AK, AJ, AO, AP), fallback to text extraction
    const csvVitals = vitalsByDoc.get(doc);
    const pesoVal = (csvVitals?.peso || vitals.peso || "").trim();
    const tallaVal = (csvVitals?.talla || vitals.talla || "").trim();
    const tasVal = (csvVitals?.tas || vitals.tas || "").trim();
    const tadVal = (csvVitals?.tad || vitals.tad || "").trim();

    if (pesoVal) {
      if (isValidPeso(pesoVal)) {
        setIfCsvPresent(24, pesoVal, "Campo 23 Peso (AK)");
      } else {
        details.push(
          `[ADVERTENCIA V23] Peso inválido/cero ("${pesoVal}") ignorado${isExisting ? "; se conserva valor previo" : ""}.`
        );
      }
    }
    if (tallaVal) {
      if (isValidTalla(tallaVal)) {
        setIfCsvPresent(25, tallaVal, "Campo 24 Talla (AJ)");
      } else {
        details.push(
          `[ADVERTENCIA V24] Talla inválida/cero ("${tallaVal}") ignorada${isExisting ? "; se conserva valor previo" : ""}.`
        );
      }
    }
    if (tasVal) {
      if (isValidTas(tasVal)) {
        setIfCsvPresent(26, tasVal, "Campo 25 TAS (AO)");
      } else {
        details.push(
          `[ADVERTENCIA V25] TAS fuera de rango ("${tasVal}") ignorada.`
        );
      }
    }
    if (tadVal) {
      const effectiveTas = row[26] && isValidTas(row[26]) ? row[26] : tasVal;
      if (isValidTad(tadVal, effectiveTas)) {
        setIfCsvPresent(27, tadVal, "Campo 26 TAD (AP)");
      } else {
        details.push(
          `[ADVERTENCIA V26] TAD fuera de rango o >= TAS ("${tadVal}") ignorada.`
        );
      }
    }

    // Check RESULTADOS DE EXAMENES across patient's consultations -> Campo 27 = "EXISTE"
    const examTexts = patientConsults
      .map((c) => c.resultadosExamenes.trim())
      .filter((txt) => txt !== "" && txt !== "." && txt !== "-");
    const hasExamenesWarning = examTexts.length > 0;
    if (hasExamenesWarning) {
      existeWarningsCount++;
      row[28] = "EXISTE";
      const preview = examTexts[0].replace(/\s+/g, " ").slice(0, 140);
      details.push(
        `[ADVERTENCIA EXISTE] Campo 27 marcado como "EXISTE" por contenido en RESULTADOS DE EXÁMENES: "${preview}${examTexts[0].length > 140 ? "..." : ""}"`
      );
    }

    // Fill any remaining empty cells with defaults (preserving existing Excel values)
    const novitCols: string[] = [];
    for (let c = 0; c < CAC_HEADERS.length; c++) {
      if (!row[c] || row[c].trim() === "") {
        const def = getStaticDefault(c, config);
        row[c] = def;
        if (
          (VITALS_ONLY_INDICES as readonly number[]).includes(c) &&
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
        `[ADVERTENCIA NOVIT] Sin signos vitales en CSV/Excel para: ${novitCols.join(", ")}`
      );
    }

    if (isExisting) {
      const targetIdx = existingByDoc.get(doc)!;
      existingRows[targetIdx] = row;
      if (flagV18Red) redV18RowIndices.add(targetIdx);
      updatedCount++;
      manifestEntries.push({
        documento: doc,
        nombre: fullName,
        status: "UPDATED",
        hasVitalsWarning,
        hasExamenesWarning,
        details:
          details.length > 0
            ? details
            : ["Verificado en CSV; sin cambios respecto al Excel previo."],
      });
    } else {
      existingRows.push(row);
      const newIdx = existingRows.length - 1;
      existingByDoc.set(doc, newIdx);
      if (flagV18Red) redV18RowIndices.add(newIdx);
      appendedCount++;
      manifestEntries.push({
        documento: doc,
        nombre: fullName,
        status: "APPENDED",
        hasVitalsWarning,
        hasExamenesWarning,
        details: [
          `Nuevo paciente agregado (${hasHta ? "HTA" : ""}${hasHta && hasDm ? "+" : ""}${hasDm ? "DM" : ""}).`,
          ...details,
        ],
      });
    }
  }

  // Existing Excel patients not present in this month's CSV (still sanitize names & V34)
  for (let i = 0; i < excelInputRows; i++) {
    const row = existingRows[i];
    row[0] = sanitizeName(row[0]);
    row[1] = row[1] ? sanitizeName(row[1]) : "NONE";
    row[2] = sanitizeName(row[2]);
    row[3] = row[3] ? sanitizeName(row[3]) : "NOAP";
    if (row[42] === "9998") row[42] = "9988";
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
        hasExamenesWarning: false,
        details: [
          "Paciente no aparece en el CSV del periodo; fila conservada sin modificaciones.",
        ],
      });
    }
  }

  // Build a clean output workbook while preserving exact visual styles, widths, and formats
  const outWorkbook = new ExcelJS.Workbook();
  const outSheet = outWorkbook.addWorksheet(CAC_SHEET_NAME, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const srcHeaderRow = srcSheet.getRow(1);
  const srcTemplateRow = srcSheet.getRow(2);

  // Copy column widths
  outSheet.columns = CAC_HEADERS.map((header, c) => {
    const srcCol = srcSheet.getColumn(srcColForCacIdx(c));
    return {
      header,
      key: `col_${c}`,
      width: srcCol.width ?? 22,
    };
  });

  // Style header row
  const outHeaderRow = outSheet.getRow(1);
  if (srcHeaderRow.height) outHeaderRow.height = srcHeaderRow.height;
  for (let c = 0; c < CAC_HEADERS.length; c++) {
    const cell = outHeaderRow.getCell(c + 1);
    cell.value = CAC_HEADERS[c];
    cell.style = cloneStyle(srcHeaderRow.getCell(srcColForCacIdx(c)).style);
  }
  outHeaderRow.commit();

  // Pre-clone template data styles for all 121 columns
  const dataColStyles = CAC_HEADERS.map((_, c) =>
    cloneStyle(srcTemplateRow.getCell(srcColForCacIdx(c)).style)
  );

  for (let r = 0; r < existingRows.length; r++) {
    const rowVals = existingRows[r];
    const outRow = outSheet.getRow(r + 2);
    if (srcTemplateRow.height) outRow.height = srcTemplateRow.height;
    for (let c = 0; c < CAC_HEADERS.length; c++) {
      const cell = outRow.getCell(c + 1);
      cell.style = cloneStyle(dataColStyles[c]);
      if (c === 17 && redV18RowIndices.has(r)) {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFC7CE" },
        };
        cell.font = {
          ...(cell.font ?? {}),
          color: { argb: "FF9C0006" },
          bold: true,
        };
      }
      cell.value = toExcelCellValue(rowVals[c], c);
    }
    outRow.commit();
  }

  const outXlsxBuffer = (await outWorkbook.xlsx.writeBuffer()) as ArrayBuffer;

  const baseFilename = `${config.ipsCode}_${formatCutoffForFilename(config.fechaCorte)}_ERC_PRECURSORAS`;

  // Build delimited .txt content (sanitize EXISTE -> 99, no header row by default, CRLF)
  const txtDataRows = existingRows.map(sanitizeRowForTxt);
  const txtRows: string[][] = config.includeTxtHeader
    ? [[...CAC_HEADERS], ...txtDataRows]
    : txtDataRows;
  const txtContent = txtRows
    .map((r) =>
      r
        .map((cell) => escapeDelimitedCell(cell, config.txtDelimiter))
        .join(config.txtDelimiter)
    )
    .join("\r\n");

  // Compress .txt into a .zip archive
  const zip = new JSZip();
  zip.file(`${baseFilename}.txt`, txtContent);
  const txtZipBuffer = await zip.generateAsync({
    type: "arraybuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  const stats = {
    excelInputRows,
    csvTotalRows: consultations.length,
    csvUniquePatients: csvByDoc.size,
    vitalsCsvRows: vitalsRecords.length,
    updatedCount,
    appendedCount,
    preservedCount,
    skippedIneligibleCount,
    novitWarningsCount,
    existeWarningsCount,
    totalOutputRows: existingRows.length,
  };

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
    `- Consultas en CSV Informacion Mensual: ${stats.csvTotalRows} (${stats.csvUniquePatients} pacientes unicos)`,
    `- Registros en CSV Signos Vitales: ${stats.vitalsCsvRows}`,
    `- Pacientes actualizados (UPDATED): ${stats.updatedCount}`,
    `- Pacientes nuevos agregados (APPENDED): ${stats.appendedCount}`,
    `- Pacientes conservados sin cambios (PRESERVED): ${stats.preservedCount}`,
    `- Pacientes CSV omitidos por no ser HTA/DM (SKIPPED): ${stats.skippedIneligibleCount}`,
    `- Advertencias por signos vitales faltantes Campo 23-26 (NOVIT): ${stats.novitWarningsCount}`,
    `- Advertencias por resultados de examenes en Campo 27 (EXISTE): ${stats.existeWarningsCount}`,
    `- Total filas en archivo final: ${stats.totalOutputRows}`,
    "",
    "DETALLE POR PACIENTE:",
    "----------------------------------------------------------------------",
    ...manifestEntries.map(
      (e) =>
        `[${e.status}]${e.hasVitalsWarning ? " [WARN: NOVIT]" : ""}${e.hasExamenesWarning ? " [WARN: CAMPO 27 EXISTE]" : ""} Doc: ${e.documento} | ${e.nombre}\n  - ${e.details.join("\n  - ")}`
    ),
  ];

  return {
    headers: CAC_HEADERS,
    rows: existingRows,
    xlsxBuffer: outXlsxBuffer,
    txtContent,
    txtZipBuffer,
    manifestText: manifestLines.join("\r\n"),
    baseFilename,
    stats,
    manifestEntries,
  };
}

/**
 * Excel-only mode: reads a manually corrected .xlsx, sanitizes names, ensures
 * Fecha de Corte & V34=9988, strips helper col F if present, and exports .xlsx,
 * .txt (with EXISTE->99), .zip, and Manifest Log without any CSV migration.
 */
export async function processExcelOnly(
  xlsxBuffer: ArrayBuffer,
  config: ProcessingConfig
): Promise<ProcessResult> {
  const srcWorkbook = new ExcelJS.Workbook();
  await srcWorkbook.xlsx.load(xlsxBuffer);

  const srcSheet =
    srcWorkbook.getWorksheet(CAC_SHEET_NAME) ?? srcWorkbook.worksheets[0];
  if (!srcSheet || srcSheet.rowCount === 0) {
    throw new Error("El archivo Excel está vacío.");
  }

  const h5 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(5).value);
  const h6 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(6).value);
  const h7 = normalizeExcelCellValue(srcSheet.getRow(1).getCell(7).value);
  const hasHelperColF =
    h6 === "" && h5.startsWith("Campo 5") && h7.startsWith("Campo 6");

  const srcColForCacIdx = (cacIdx: number): number =>
    hasHelperColF && cacIdx >= 5 ? cacIdx + 2 : cacIdx + 1;

  const existingRows: string[][] = [];
  const manifestEntries: ManifestEntry[] = [];
  let novitWarningsCount = 0;
  let existeWarningsCount = 0;

  for (let r = 2; r <= srcSheet.rowCount; r++) {
    const xlRow = srcSheet.getRow(r);
    const rowVals: string[] = [];
    let isBlank = true;

    for (let c = 0; c < CAC_HEADERS.length; c++) {
      const val = normalizeExcelCellValue(
        xlRow.getCell(srcColForCacIdx(c)).value
      );
      if (val !== "") isBlank = false;
      rowVals.push(val);
    }
    if (isBlank) continue;

    rowVals[0] = sanitizeName(rowVals[0]);
    rowVals[1] = rowVals[1] ? sanitizeName(rowVals[1]) : "NONE";
    rowVals[2] = sanitizeName(rowVals[2]);
    rowVals[3] = rowVals[3] ? sanitizeName(rowVals[3]) : "NOAP";
    if (rowVals[42] === "9998") rowVals[42] = "9988";
    rowVals[120] = config.fechaCorte;

    const hasNovit = VITALS_ONLY_INDICES.some((idx) => rowVals[idx] === "NOVIT");
    const hasExiste = rowVals[28] === "EXISTE";
    if (hasNovit) novitWarningsCount++;
    if (hasExiste) existeWarningsCount++;

    existingRows.push(rowVals);
    manifestEntries.push({
      documento: rowVals[5],
      nombre: [rowVals[0], rowVals[1], rowVals[2], rowVals[3]].join(" "),
      status: "EXCEL_ONLY",
      hasVitalsWarning: hasNovit,
      hasExamenesWarning: hasExiste,
      details: [
        "Exportado desde modo Solo Excel (sin migración CSV).",
        ...(hasNovit ? ["[ADVERTENCIA NOVIT] Aún contiene NOVIT en Campo 23-26."] : []),
        ...(hasExiste ? ['[ADVERTENCIA EXISTE] Campo 27="EXISTE" en Excel (convertido a 99 en .txt).'] : []),
      ],
    });
  }

  const outWorkbook = new ExcelJS.Workbook();
  const outSheet = outWorkbook.addWorksheet(CAC_SHEET_NAME, {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const srcHeaderRow = srcSheet.getRow(1);
  const srcTemplateRow = srcSheet.getRow(2);

  outSheet.columns = CAC_HEADERS.map((header, c) => ({
    header,
    key: `col_${c}`,
    width: srcSheet.getColumn(srcColForCacIdx(c)).width ?? 22,
  }));

  const outHeaderRow = outSheet.getRow(1);
  if (srcHeaderRow.height) outHeaderRow.height = srcHeaderRow.height;
  for (let c = 0; c < CAC_HEADERS.length; c++) {
    const cell = outHeaderRow.getCell(c + 1);
    cell.value = CAC_HEADERS[c];
    cell.style = cloneStyle(srcHeaderRow.getCell(srcColForCacIdx(c)).style);
  }
  outHeaderRow.commit();

  const dataColStyles = CAC_HEADERS.map((_, c) =>
    cloneStyle(srcTemplateRow.getCell(srcColForCacIdx(c)).style)
  );

  for (let r = 0; r < existingRows.length; r++) {
    const rowVals = existingRows[r];
    const outRow = outSheet.getRow(r + 2);
    if (srcTemplateRow.height) outRow.height = srcTemplateRow.height;
    for (let c = 0; c < CAC_HEADERS.length; c++) {
      const cell = outRow.getCell(c + 1);
      cell.style = cloneStyle(dataColStyles[c]);
      cell.value = toExcelCellValue(rowVals[c], c);
    }
    outRow.commit();
  }

  const outXlsxBuffer = (await outWorkbook.xlsx.writeBuffer()) as ArrayBuffer;
  const baseFilename = `${config.ipsCode}_${formatCutoffForFilename(config.fechaCorte)}_ERC_PRECURSORAS`;

  const txtDataRows = existingRows.map(sanitizeRowForTxt);
  const txtRows: string[][] = config.includeTxtHeader
    ? [[...CAC_HEADERS], ...txtDataRows]
    : txtDataRows;
  const txtContent = txtRows
    .map((r) =>
      r
        .map((cell) => escapeDelimitedCell(cell, config.txtDelimiter))
        .join(config.txtDelimiter)
    )
    .join("\r\n");

  const zip = new JSZip();
  zip.file(`${baseFilename}.txt`, txtContent);
  const txtZipBuffer = await zip.generateAsync({
    type: "arraybuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 9 },
  });

  const stats = {
    excelInputRows: existingRows.length,
    csvTotalRows: 0,
    csvUniquePatients: 0,
    vitalsCsvRows: 0,
    updatedCount: 0,
    appendedCount: 0,
    preservedCount: existingRows.length,
    skippedIneligibleCount: 0,
    novitWarningsCount,
    existeWarningsCount,
    totalOutputRows: existingRows.length,
  };

  const manifestLines: string[] = [
    "======================================================================",
    "MANIFEST LOG - MODO SOLO EXCEL (SIN CSV)",
    `Fecha de generacion: ${new Date().toISOString()}`,
    `Archivo base salida: ${baseFilename}`,
    `Fecha de Corte (Campo 82): ${config.fechaCorte}`,
    "======================================================================",
    "",
    `Total filas procesadas: ${stats.totalOutputRows}`,
    `Advertencias NOVIT restantes: ${stats.novitWarningsCount}`,
    `Advertencias EXISTE (convertidas a 99 en .txt): ${stats.existeWarningsCount}`,
  ];

  return {
    headers: CAC_HEADERS,
    rows: existingRows,
    xlsxBuffer: outXlsxBuffer,
    txtContent,
    txtZipBuffer,
    manifestText: manifestLines.join("\r\n"),
    baseFilename,
    stats,
    manifestEntries,
  };
}
