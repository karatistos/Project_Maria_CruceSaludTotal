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

/**
 * Parses an RFC-4180 semicolon-delimited CSV string with multiline quoted
 * fields, skipping any leading blank lines and indexing by position to avoid
 * duplicate header collisions (e.g., "Ocupación del paciente").
 */
export function parseMotivoCsv(rawText: string): CsvConsultation[] {
  const text = rawText.replace(/^\uFEFF/, ""); // Strip UTF-8 BOM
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
    } else if (ch === ";") {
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

  // Find header row (skipping leading empty lines)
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
