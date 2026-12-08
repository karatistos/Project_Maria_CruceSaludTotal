export interface CsvConsultation {
  estado: string;
  fechaInicio: string;
  tipoDocumento: string;
  documento: string;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  segundoApellido: string;
  sexo: string;
  fechaNacimiento: string;
  ciudad: string;
  telefono: string;
  erp: string;
  tipoUsuarioRips: string;
  vihSida: string;
  hepatitisC: string;
  dxPrincipal: string;
  dxSecundarios: string;
  etnia: string;
  enfermedadActual: string;
  estadoSalud: string;
  resultadosExamenes: string;
}

export interface VitalsCsvRecord {
  documento: string;
  fecha: string;
  peso: string; // Column AK (0-based index 36) -> Campo 23
  talla: string; // Column AJ (0-based index 35) -> Campo 24
  tas: string; // Column AO (0-based index 40) -> Campo 25
  tad: string; // Column AP (0-based index 41) -> Campo 26
}

/** Shared RFC-4180 delimited parser supporting multiline quoted fields. */
function parseDelimitedRows(rawText: string, delimiter: string): string[][] {
  const text = rawText.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i++;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else if (ch === "\n") {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function detectDelimiter(rawText: string): string {
  const sample = rawText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .find((line) => line.trim().length > 0) ?? "";
  const semiCount = (sample.match(/;/g) ?? []).length;
  const commaCount = (sample.match(/,/g) ?? []).length;
  return semiCount >= commaCount ? ";" : ",";
}

/**
 * Parses the primary "Reporte de Motivo" CSV (semicolon-delimited, skipping
 * leading blank lines and indexing by position to avoid duplicate headers).
 */
export function parseMotivoCsv(rawText: string): CsvConsultation[] {
  const rows = parseDelimitedRows(rawText, ";");

  const headerIdx = rows.findIndex(
    (r) => r.length > 5 && r.some((cell) => cell.trim() === "Documento")
  );
  if (headerIdx === -1) {
    throw new Error(
      'No se encontró la fila de encabezados con la columna "Documento" en el CSV.'
    );
  }

  const headers = rows[headerIdx].map((h) => h.trim());
  const idx = (name: string, fallback: number): number => {
    const found = headers.indexOf(name);
    return found !== -1 ? found : fallback;
  };

  const cEstado = idx("Estado", 1);
  const cFechaInicio = idx("Fecha inicio", 2);
  const cTipoDoc = idx("Tipo de documento", 4);
  const cDoc = idx("Documento", 5);
  const cNom1 = idx("Primer Nombre", 6);
  const cNom2 = idx("Segundo Nombre", 7);
  const cApe1 = idx("Primer Apellido", 8);
  const cApe2 = idx("Segundo Apellido", 9);
  const cSexo = idx("Sexo", 10);
  const cNac = idx("Fecha de Nacimiento", 11);
  const cCiudad = idx("Ciudad", 17);
  const cTel = idx("Teléfono", 19);
  const cErp = idx("ERP", 21);
  const cRips = idx("Tipo de usuario (RIPS)", 23);
  const cVih = idx("VIH / SIDA", 28);
  const cHepC = idx("HEPATITIS C", 30);
  const cDxP = idx("Diagnóstico Principal", 31);
  const cDxS = idx("Diagnósticos Secundarios", 32);
  const cEtnia = idx("ETNIA", 45);
  const cEnf = idx("ENFERMEDAD ACTUAL", 50);
  const cEstSalud = idx("ESTADO DE SALUD DEL PACIENTE", 51);
  const cResEx = idx("RESULTADOS  DE EXÁMENES", 53);

  const consultations: CsvConsultation[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length === 1 && row[0].trim() === "") continue;
    const doc = (row[cDoc] ?? "").trim();
    if (!doc) continue;

    consultations.push({
      estado: (row[cEstado] ?? "").trim(),
      fechaInicio: (row[cFechaInicio] ?? "").trim(),
      tipoDocumento: (row[cTipoDoc] ?? "").trim(),
      documento: doc,
      primerNombre: (row[cNom1] ?? "").trim(),
      segundoNombre: (row[cNom2] ?? "").trim(),
      primerApellido: (row[cApe1] ?? "").trim(),
      segundoApellido: (row[cApe2] ?? "").trim(),
      sexo: (row[cSexo] ?? "").trim(),
      fechaNacimiento: (row[cNac] ?? "").trim(),
      ciudad: (row[cCiudad] ?? "").trim(),
      telefono: (row[cTel] ?? "").trim(),
      erp: (row[cErp] ?? "").trim(),
      tipoUsuarioRips: (row[cRips] ?? "").trim(),
      vihSida: (row[cVih] ?? "").trim(),
      hepatitisC: (row[cHepC] ?? "").trim(),
      dxPrincipal: (row[cDxP] ?? "").trim(),
      dxSecundarios: (row[cDxS] ?? "").trim(),
      etnia: (row[cEtnia] ?? "").trim(),
      enfermedadActual: (row[cEnf] ?? "").trim(),
      estadoSalud: (row[cEstSalud] ?? "").trim(),
      resultadosExamenes: (row[cResEx] ?? "").trim(),
    });
  }

  return consultations;
}

/**
 * Parses the secondary "Signos Vitales" CSV:
 * - Campo 23 (Peso): Column AK (0-based index 36)
 * - Campo 24 (Talla): Column AJ (0-based index 35)
 * - Campo 25 (TAS): Column AO (0-based index 40)
 * - Campo 26 (TAD): Column AP (0-based index 41)
 */
export function parseVitalsCsv(rawText: string): VitalsCsvRecord[] {
  const delimiter = detectDelimiter(rawText);
  const rows = parseDelimitedRows(rawText, delimiter);

  const headerIdx = rows.findIndex(
    (r) =>
      r.length > 5 &&
      r.some((cell) => {
        const norm = cell.trim().toLowerCase();
        return norm === "documento" || norm === "identificación" || norm === "identificacion";
      })
  );

  if (headerIdx === -1) {
    throw new Error(
      'No se encontró la columna "Documento" en el CSV de Signos Vitales.'
    );
  }

  const headers = rows[headerIdx].map((h) => h.trim().toLowerCase());
  const cDoc = headers.findIndex(
    (h) => h === "documento" || h === "identificación" || h === "identificacion"
  );
  const cFecha = headers.findIndex(
    (h) => h.includes("fecha inicio") || h.includes("fecha consulta") || h === "fecha"
  );

  // Fixed Excel-letter column indices: AJ=35, AK=36, AO=40, AP=41
  const COL_AJ = 35;
  const COL_AK = 36;
  const COL_AO = 40;
  const COL_AP = 41;

  const records: VitalsCsvRecord[] = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length === 1 && row[0].trim() === "") continue;
    const doc = (row[cDoc !== -1 ? cDoc : 5] ?? "").trim();
    if (!doc) continue;

    records.push({
      documento: doc,
      fecha: cFecha !== -1 ? (row[cFecha] ?? "").trim() : "",
      peso: (row[COL_AK] ?? "").trim(),
      talla: (row[COL_AJ] ?? "").trim(),
      tas: (row[COL_AO] ?? "").trim(),
      tad: (row[COL_AP] ?? "").trim(),
    });
  }

  return records;
}
