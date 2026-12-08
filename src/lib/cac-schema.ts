export const CAC_SHEET_NAME = "ESTRUCTURA_CARGUE_ERC";

export const HTA_CODES = ["I10X"] as const;

export const DM_CODES = [
  "E139",
  "E119",
  "E109",
  "E103",
  "E108",
  "E107",
  "E105",
  "E149",
  "E115",
  "G632",
  "E106",
  "E132",
  "E116",
  "E104",
  "E118",
] as const;

export const DANE_MUNICIPALITY_MAP: Record<string, string> = {
  BUCARAMANGA: "68001",
  FLORIDABLANCA: "68276",
  PIEDECUESTA: "68547",
  GIRON: "68307",
  LEBRIJA: "68406",
  BUCARASICA: "54109",
};

/**
 * Official 121 CAC ERC Precursoras columns (Campo 1 to Campo 82),
 * excluding the removed helper column F.
 */
export const CAC_HEADERS: readonly string[] = [
  "Campo 1 Primer nombre del usuario",
  "Campo 2 Segundo nombre del usuario",
  "Campo 3 Primer apellido del usuario",
  "Campo 4 Segundo apellido del usuario",
  "Campo 5 Tipo de Identificación del usuario",
  "Campo 6 Número de Identificación del usuario",
  "Campo 7 Fecha de nacimiento",
  "Campo 8 Sexo",
  "Campo 9 Régimen de afiliación AL SGSS",
  "Campo 10 Código de la EPS o de la entidad territorial",
  "Campo 11 Código pertenencia étnica",
  "Campo 12 Grupo poblacional",
  "Campo 13 Municipio de residencia",
  "Campo 14 número telefónico del paciente (incluyendo a familiares y cuidadores)",
  "Campo 15 Fecha de afiliación a la EPS que registra",
  "Campo 16 Código de la IPS donde se hace seguimiento al usuario",
  "Campo 17 Fecha de ingreso al programa de atención renal (renoprotección, nefroprotección, protección renal, prediálisis) dentro de la EAPB/Ente territorial que reporta",
  "Campo 18 El usuario tiene diagnóstico confirmado de Hipertensión Arterial -HTA (CIE-10 con códigos entre I10-I159)",
  "Campo 19 Fecha de diagnostico de la Hipertension Arterial",
  "Campo 19.1 Costo HTA durante el período de reporte",
  "Campo 20 El usuario tiene diagnóstico confirmado de Diabetes Mellitus- DM (CIE-10 con códigos entre E10-E149; O24-O249; P702)",
  "Campo 21 Fecha de diagnostico de la Diabetes Mellitus",
  "Campo 21.1 Costo DM durante el período de reporte",
  "Campo 22 Etiología de la ERC",
  "Campo 23 Peso (kg)",
  "Campo 24 Talla (cm)",
  "Campo 25 Tensión arterial sistólica (mm de Hg)",
  "Campo 26 Tensión arterial diastólica (mm de Hg)",
  "Campo 27 Creatinina (mg/dl)",
  "Campo 27.1 Fecha de última Creatinina",
  "Campo 28 Hemoglobina Glicosilada",
  "Campo 28.1 Fecha de última Hemoglobina Glicosilada",
  "Campo 29 Albuminuria",
  "Campo 29.1 Fecha de la última Albuminuria",
  "Campo 30 Relación Albuminuria/Creatinuria",
  "Campo 30.1 Fecha de la última Creatinuria",
  "Campo 31 Colesterol total",
  "Campo 31.1 Fecha de la último Colesterol total",
  "Campo 32 HDL",
  "Campo 32.1 Fecha de la último HDL",
  "Campo 33 LDL",
  "Campo 33.1 Fecha del último LDL",
  "Campo 34 PTH",
  "Campo 34.1 Fecha de la última PTH",
  "Campo 35 Tasa de filtración glomerular (TFGe) según Cockroft-Gault (en adultos) y Swhartz (en menores de 18 años) o FRR estimada mediante el cálculo del Kru, dentro del periodo del reporte",
  "Campo 36 El usuario recibe Inhibidor de la Enzima convertidora de angiotensina (IECA)",
  "Campo 37 El usuario recibe Inhibidor de la Enzima convertidora de angiotensina (IECA)",
  "Campo 38 El usuario tiene diagnóstico de enfermedad renal crónica en cualquier de sus estadios",
  "Campo 39 Estadio de ERC (Enfermedad Renal: Ver las notas finales numeral V)",
  "Campo 40 Fecha de diagnóstico de ERC estadio 5 (Solo aplica si marco la opción 5 de la pregunta anterior)",
  "Campo 41 La persona se encuentra en un programa de atención de ERC (renoprotección, nefroprotección, protección renal, prediálisis)",
  "Campo 42 TFG a la fecha, en que el usuario inicio la primera terapia de reemplazo renal -TRR",
  "Campo 43 Modo de Inicio de la Terapia de Reemplazo Renal (primera TRR)",
  "Campo 44 Fecha en que se inicio la terapia de reemplazo renal que recibe el usuario en el momento de la fecha de corte. Sí el Trasplante es la terapia reportada, esta Fecha se refiere a la Fecha de trasplante",
  "Campo 45 Fecha de Ingreso a la Unidad Renal Actual que le presta el servicio en el momento de la fecha de corte, en cualquier modalidad de terapia dialítica (Unidad Actual)",
  "Campo 46 Hemodiálisis (HD)",
  "Campo 47 Dosis de diálisis (Kt/V) single pool",
  "Campo 48 Costo total de la hemodiálisis HD durante el período de reporte",
  "Campo 49 Diálisis peritoneal (DP)",
  "Campo 50 Dosis de diálisis (Kt/V) dpd. KTV/dpd: de máximo cuatro meses de antigüedad contados a partir de la fecha de corte",
  "Campo 51 Numero de horas de hemodiálisis",
  "Campo 52 Peritonitis",
  "Campo 53 Costo DP durante el período de reporte",
  "Campo 54 Vacuna Hepatitis B",
  "Campo 55 Registre la fecha de diagnóstico de la infección por Hepatitis B, si el usuario la ha presentado",
  "Campo 56 Registre la fecha de diagnóstico de la infección por Hepatitis C, si el usuario la ha presentado",
  "Campo 57 Terapia no Dialítica para ERC estadio 5 (también llamada tratamiento médico de nefroproteción)",
  "Campo 58 Costo de la terapia ERC estadio 5 con tratamiento médico",
  "Campo 59 Hemoglobina. (aplica solo cuando el usuario está en diálisis). Las hemoglobinas deben ser del último trimestre contado a partir de la fecha de corte y sus tomas debieron ser pre-diálisis en personas en hemodiálisis",
  "Campo 60 Albúmina Sérica (aplica solo cuando el usuario está en diálisis). La albúmina debe tener máximo tres meses de antigüedad a partir de la fecha de corte y su toma debió ser pre-diálisis en personas en hemodiálisis",
  "Campo 61 Fósforo (P) (aplica solo cuando el usuario está en diálisis). Los niveles séricos de fósforo deben ser del último trimestre contado a partir de la fecha de corte y sus tomas debieron ser pre-diálisis en personas en hemodiálisis",
  "Campo 62 Última valoración clínica por nefrología dentro del periodo de reporte de pacientes con ERC estadio 5 en diálisis o con TMND,en relación con la posibilidad de trasplante renal",
  "Campo 62.1 ¿Se reportó cáncer activo en los últimos 12 meses, como contraindicación para el transplante renal, en la valoración de nefrología?",
  "Campo 62.2 ¿Se reportó infección crónica o activa no tratada o no controlada hasta en los últimos tres meses antes de la fecha de corte, como contraindicación para el transplante renal, en la valoración de nefrología?",
  "Campo 62.3 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología que el paciente NO ha manifestado su deseo de trasplantarse?",
  "Campo 62.4 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología que el paciente presenta esperanza de vida menor o igual a 6 meses?",
  "Campo 62.5 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología que el paciente presenta potenciales limitaciones al autocuidado y adherencia al tratamiento post trasplante?",
  "Campo 62.6 ¿Se reportó enfermedad cardiaca, cerebrovascular o vascular periférica, como contraindicación para el transplante renal, en la valoración de nefrología?",
  "Campo 62.7 ¿Se reportó infección por el VIH, como contraindicación para el transplante renal, en la valoración de nefrología?",
  "Campo 62.8 ¿Se reportó infección por el VHC, como contraindicación para el transplante renal, en la valoración de nefrología?",
  "Campo 62.9 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología, que el paciente presenta enfermedad inmunológica activa los últimos tres meses antes de la fecha de corte?",
  "Campo 62.10 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología, que el paciente presenta enfermedad pulmonar crónica?",
  "Campo 62.11 ¿Se reportó como contraindicación para el transplante renal, en la valoración de nefrología, que el paciente presenta otras enfermedades crónicas?",
  "Campo 63 Fecha de Ingreso a lista de espera para la realización del trasplante",
  "Campo 63.1 Registre el código de la IPS donde está en lista de espera",
  "Campo 64 ¿El usuario ha recibido trasplante renal?",
  "Campo 65 Código de la EPS que realizó el trasplante",
  "Campo 66 Código de la IPS o Grupo de trasplante, que realizó el último trasplante renal",
  "Campo 67 Tipo de donante",
  "Campo 68 Costo del trasplante",
  "Campo 69 ¿El usuario ha presentado alguna complicación relacionada con el trasplante renal?",
  "Campo 69.1 Fecha de diagnóstico si ha presentado infección por Citomegalovirus",
  "Campo 69.2 Fecha de diagnóstico si ha presentado infección por hongos",
  "Campo 69.3 Fecha de diagnóstico si ha presentado infección por tuberculosis",
  "Campo 69.4 Fecha de diagnóstico si ha presentado alguna complicación vascular",
  "Campo 69.5 Fecha de diagnóstico si ha presentado alguna complicación urológica",
  "Campo 69.6 Fecha de diagnóstico si ha presentado alguna complicación herida quirúrgica",
  "Campo 69.7 Fecha del primer diagnóstico de cáncer",
  "Campo 70 Cuantos médicamentos inmunosupresores se formularon para el manejo en este último corte",
  "Campo 70.1 En algún momento, desde el último reporte hasta el reporte actual ha recibido metilprednisolona",
  "Campo 70.2 En algún momento, desde el último reporte hasta el reporte actual ha recibido azatioprina",
  "Campo 70.3 En algún momento, desde el último reporte hasta el reporte actual ha recibido ciclosporina",
  "Campo 70.4 En algún momento, desde el último reporte hasta el reporte actual ha recibido micofenolato",
  "Campo 70.5 En algún momento, desde el último reporte hasta el reporte actual ha recibido tacrolimus",
  "Campo 70.6 En algún momento, desde el último reporte hasta el reporte actual ha recibido prednisona",
  "Campo 70.7 En el periodo del reporte, el paciente ha recibido para el manejo de trasplante renal, medicamentos inmunosupresores no incluidos en las Campo iables 70.1 a 70.6 o no incluidos en el plan de beneficios (medicamento 1)",
  "Campo 70.8 En el periodo del reporte, el paciente ha recibido para el manejo de trasplante renal, medicamentos inmunosupresores no incluidos en las Campo iables 70.1 a 70.6 o no incluidos en el plan de beneficios (medicamento 2)",
  "Campo 70.9 En el periodo del reporte, el paciente ha recibido para el manejo de trasplante renal, medicamentos inmunosupresores no incluidos en las Campo iables 70.1 a 70.6 o no incluidos en el plan de beneficios (medicamento 3)",
  "Campo 71 ¿Cuantos episodios de rechazo agudo en los últimos 12 meses al trasplante, confirmado por biopsia, ha presentado el usuario?",
  "Campo 72 Fecha del primer rechazo del injerto",
  "Campo 73 Fecha de retorno a diálisis",
  "Campo 74 Número de trasplantes renales que ha recibido",
  "Campo 75 Costo de la terapia postrasplante",
  "Campo 76 Tiempo de prestación de servicios",
  "Campo 77 Costo Total",
  "Campo 78 Código de la EPS de origen",
  "Campo 79 Novedad con respecto al reporte anterior",
  "Campo 80 Causa de Muerte",
  "Campo 80.1 Fecha de muerte",
  "Campo 81 Código único de identificación BDUA",
  "Campo 82 Fecha de Corte",
];

/** 0-based indices in CAC_HEADERS for vitals only (Campo 23 to Campo 26). */
export const VITALS_ONLY_INDICES = [24, 25, 26, 27] as const; // Campo 23, 24, 25, 26

export interface ProcessingConfig {
  fechaCorte: string; // Campo 82 (YYYY-MM-DD)
  fechaAfiliacionDefault: string; // Campo 15 (YYYY-MM-DD)
  fechaDxHtaDefault: string; // Campo 19 (YYYY-MM-DD)
  txtDelimiter: "\t" | ";" | "," | "|";
  includeTxtHeader: boolean;
  ipsCode: string; // Campo 16
}

export const DEFAULT_CONFIG: ProcessingConfig = {
  fechaCorte: "2027-06-30",
  fechaAfiliacionDefault: "2026-02-27",
  fechaDxHtaDefault: "2026-02-27",
  txtDelimiter: "\t",
  includeTxtHeader: false,
  ipsCode: "680010393008",
};

/**
 * Returns the static default value for a 0-based CAC column index when both
 * CSV and existing Excel are empty (or when appending a new patient).
 */
export function getStaticDefault(colIdx: number, cfg: ProcessingConfig): string {
  // Vitals only (Campo 23 to Campo 26) -> "NOVIT"
  if (colIdx >= 24 && colIdx <= 27) {
    return "NOVIT";
  }

  switch (colIdx) {
    case 10: // Campo 11 Etnia
      return "6";
    case 11: // Campo 12 Grupo poblacional
      return "31";
    case 14: // Campo 15 Fecha afiliación EPS
      return cfg.fechaAfiliacionDefault;
    case 15: // Campo 16 Código IPS
      return cfg.ipsCode;
    case 16: // Campo 17 Fecha ingreso programa renal
      return "1800-01-01";
    case 18: // Campo 19 Fecha dx HTA
      return cfg.fechaDxHtaDefault;
    case 19: // Campo 19.1 Costo HTA
      return "1000";
    case 21: // Campo 21 Fecha dx DM
      return "1845-01-01";
    case 22: // Campo 21.1 Costo DM
      return "98";
    case 23: // Campo 22 Etiología ERC
      return "5";
    case 28: // Campo 27 Creatinina
      return "99";
    case 29: // Campo 27.1 Fecha última Creatinina
      return "1800-01-01";
    case 30: // Campo 28 Hemoglobina Glicosilada
      return "98";
    case 31: // Campo 28.1 Fecha última Hemoglobina Glicosilada
      return "1845-01-01";
    case 32: // Campo 29 Albuminuria
      return "9999";
    case 33: // Campo 29.1 Fecha última Albuminuria
      return "1800-01-01";
    case 34: // Campo 30 Relación Albuminuria/Creatinuria
      return "9999";
    case 35: // Campo 30.1 Fecha última Creatinuria
      return "1800-01-01";
    case 36: // Campo 31 Colesterol total
      return "999";
    case 37: // Campo 31.1 Fecha último Colesterol total
      return "1845-01-01";
    case 38: // Campo 32 HDL
      return "999";
    case 39: // Campo 32.1 Fecha último HDL
      return "1845-01-01";
    case 40: // Campo 33 LDL
      return "999";
    case 41: // Campo 33.1 Fecha último LDL
      return "1845-01-01";
    case 42: // Campo 34 PTH
      return "9988";
    case 43: // Campo 34.1 Fecha última PTH
      return "1845-01-01";
    case 44: // Campo 35 TFGe
      return "999";
    case 45: // Campo 36 IECA
      return "2";
    case 46: // Campo 37 ARA-II
      return "3";
    case 47: // Campo 38 Diagnóstico ERC
      return "1";
    case 48: // Campo 39 Estadio ERC
      return "99";
    case 49: // Campo 40 Fecha dx ERC estadio 5
      return "1845-01-01";
    case 50: // Campo 41 Programa atención ERC
      return "2";
    case 51: // Campo 42 TFG inicio TRR
    case 52: // Campo 43 Modo inicio TRR
      return "99";
    case 53: // Campo 44 Fecha inicio TRR
    case 54: // Campo 45 Fecha ingreso unidad renal
      return "1845-01-01";
    case 64: // Campo 55 Fecha Hep B
    case 65: // Campo 56 Fecha Hep C
      return "1800-01-01";
    case 66: // Campo 57 TMND
      return "2";
    case 83: // Campo 63 Fecha lista espera
      return "1849-01-01";
    case 84: // Campo 63.1 IPS lista espera
      return "90";
    case 85: // Campo 64 Trasplante renal
      return "5";
    case 109: // Campo 72 Fecha primer rechazo
    case 110: // Campo 73 Fecha retorno diálisis
      return "1845-01-01";
    case 113: // Campo 76 Tiempo prestación
      return "1";
    case 114: // Campo 77 Costo Total
      return "1000";
    case 115: // Campo 78 EPS origen
      return "99";
    case 116: // Campo 79 Novedad
    case 117: // Campo 80 Causa muerte
      return "98";
    case 118: // Campo 80.1 Fecha muerte
      return "1845-01-01";
    case 119: // Campo 81 BDUA
      return "0";
    case 120: // Campo 82 Fecha de Corte
      return cfg.fechaCorte;
    default:
      break;
  }

  // Ranges:
  // Campo 46-54 (indices 55..63) -> 98
  if (colIdx >= 55 && colIdx <= 63) return "98";
  // Campo 58-62.11 (indices 67..82) -> 98
  if (colIdx >= 67 && colIdx <= 82) return "98";
  // Campo 65-69 (indices 86..90) -> 98
  if (colIdx >= 86 && colIdx <= 90) return "98";
  // Campo 69.1-69.7 (indices 91..97) -> 1845-01-01
  if (colIdx >= 91 && colIdx <= 97) return "1845-01-01";
  // Campo 70-71 (indices 98..108) -> 98
  if (colIdx >= 98 && colIdx <= 108) return "98";
  // Campo 74-75 (indices 111..112) -> 98
  if (colIdx >= 111 && colIdx <= 112) return "98";

  return "";
}
