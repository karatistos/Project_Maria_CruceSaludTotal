"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  Play,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  DEFAULT_CONFIG,
  ProcessingConfig,
} from "@/lib/cac-schema";
import { parseMotivoCsv, parseVitalsCsv } from "@/lib/csv-parser";
import {
  PatientActionStatus,
  ProcessResult,
  processErcFiles,
  processExcelOnly,
} from "@/lib/erc-processor";

type LogFilter = "ALL" | "WARNINGS" | "EXISTE" | PatientActionStatus;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function HomePage() {
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [vitalsFile, setVitalsFile] = useState<File | null>(null);
  const [excelOnlyMode, setExcelOnlyMode] = useState(false);
  const [config, setConfig] = useState<ProcessingConfig>(DEFAULT_CONFIG);
  const [showDateOptions, setShowDateOptions] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ProcessResult | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const handleProcess = async () => {
    if (!excelFile || (!excelOnlyMode && !csvFile)) return;
    setIsProcessing(true);
    setErrorMsg(null);

    try {
      const xlsxBuffer = await excelFile.arrayBuffer();
      const processed = excelOnlyMode
        ? await processExcelOnly(xlsxBuffer, config)
        : await (async () => {
            const [csvText, vitalsText] = await Promise.all([
              csvFile!.text(),
              vitalsFile ? vitalsFile.text() : Promise.resolve(null),
            ]);
            const consultations = parseMotivoCsv(csvText);
            const vitalsRecords = vitalsText ? parseVitalsCsv(vitalsText) : [];
            return processErcFiles(
              xlsxBuffer,
              consultations,
              config,
              vitalsRecords
            );
          })();
      setResult(processed);
      setLogFilter("ALL");
      setSearchQuery("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al procesar los archivos."
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const filteredManifest = useMemo(() => {
    if (!result) return [];
    const q = searchQuery.trim().toLowerCase();
    return result.manifestEntries.filter((entry) => {
      if (logFilter === "WARNINGS" && !entry.hasVitalsWarning) return false;
      if (logFilter === "EXISTE" && !entry.hasExamenesWarning) return false;
      if (
        logFilter !== "ALL" &&
        logFilter !== "WARNINGS" &&
        logFilter !== "EXISTE" &&
        entry.status !== logFilter
      ) {
        return false;
      }
      if (q) {
        return (
          entry.documento.toLowerCase().includes(q) ||
          entry.nombre.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [result, logFilter, searchQuery]);

  const statusBadge = (status: PatientActionStatus) => {
    switch (status) {
      case "UPDATED":
        return "bg-blue-100 text-blue-800 border-blue-200";
      case "APPENDED":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      case "PRESERVED":
        return "bg-slate-100 text-slate-700 border-slate-200";
      case "SKIPPED_INELIGIBLE":
        return "bg-amber-50 text-amber-800 border-amber-200";
      case "EXCEL_ONLY":
        return "bg-indigo-100 text-indigo-800 border-indigo-200";
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Actualizador ERC Precursoras
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Actualiza el archivo maestro CAC desde el CSV{" "}
            <span className="font-medium">Reporte de Motivo</span> y exporta
            en Excel (<code>.xlsx</code>), texto delimitado (<code>.txt</code>)
            y Manifest Log.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 self-start rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-800">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          100% Privado · Procesamiento local
        </div>
      </header>

      {/* Mode Toggle */}
      <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div>
          <span className="text-sm font-semibold text-slate-800">
            Modo solo Excel (sin CSV)
          </span>
          <p className="text-xs text-slate-500">
            Actívalo si ya corregiste el Excel manualmente y solo necesitas
            generar el <code>.xlsx</code>, <code>.txt</code> y{" "}
            <code>.zip</code> finales.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={excelOnlyMode}
          onClick={() => setExcelOnlyMode((prev) => !prev)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
            excelOnlyMode ? "bg-blue-600" : "bg-slate-300"
          }`}
        >
          <span
            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
              excelOnlyMode ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
      </div>

      {/* Step 1: File Upload */}
      <section
        className={`mb-6 grid gap-4 ${
          excelOnlyMode ? "md:grid-cols-1" : "md:grid-cols-3"
        }`}
      >
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/30">
          <FileSpreadsheet className="mb-2 h-9 w-9 text-emerald-600" />
          <span className="text-sm font-semibold text-slate-800">
            1. Archivo Excel Maestro (.xlsx)
          </span>
          <span className="mt-1 text-xs text-slate-500">
            {excelFile
              ? `${excelFile.name} (${(excelFile.size / 1024).toFixed(1)} KB)`
              : "Haz clic para seleccionar ERC_PRECURSORAS.xlsx"}
          </span>
          <input
            type="file"
            accept=".xlsx"
            className="hidden"
            onChange={(e) => setExcelFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {!excelOnlyMode && (
          <>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center transition hover:border-blue-400 hover:bg-blue-50/30">
              <Upload className="mb-2 h-9 w-9 text-blue-600" />
              <span className="text-sm font-semibold text-slate-800">
                2. Información Mensual (.csv)
              </span>
              <span className="mt-1 text-xs text-slate-500">
                {csvFile
                  ? `${csvFile.name} (${(csvFile.size / 1024).toFixed(1)} KB)`
                  : "Reporte de Motivo (diagnósticos y exámenes)"}
              </span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-white p-6 text-center transition hover:border-rose-400 hover:bg-rose-50/30">
              <HeartPulse className="mb-2 h-9 w-9 text-rose-600" />
              <span className="text-sm font-semibold text-slate-800">
                3. Signos Vitales (.csv){" "}
                <span className="font-normal text-slate-500">(Opcional)</span>
              </span>
              <span className="mt-1 text-xs text-slate-500">
                {vitalsFile
                  ? `${vitalsFile.name} (${(vitalsFile.size / 1024).toFixed(1)} KB)`
                  : "Columnas AK (Peso), AJ (Talla), AO (TAS), AP (TAD)"}
              </span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => setVitalsFile(e.target.files?.[0] ?? null)}
              />
            </label>
          </>
        )}
      </section>

      {/* Step 2: Configuration */}
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
            Configuración de salida
          </h2>
          <button
            type="button"
            onClick={() => setShowDateOptions((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            <Calendar className="h-3.5 w-3.5 text-slate-500" />
            {showDateOptions
              ? "Ocultar opciones de fechas"
              : "Mostrar opciones de fechas"}
            {showDateOptions ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {showDateOptions && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Fecha de Corte (Campo 82)
                </label>
                <input
                  type="date"
                  value={config.fechaCorte}
                  onChange={(e) =>
                    setConfig({ ...config, fechaCorte: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Fecha Afiliación EPS (Campo 15)
                </label>
                <input
                  type="date"
                  value={config.fechaAfiliacionDefault}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      fechaAfiliacionDefault: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Fecha Dx HTA por defecto (Campo 19)
                </label>
                <input
                  type="date"
                  value={config.fechaDxHtaDefault}
                  onChange={(e) =>
                    setConfig({ ...config, fechaDxHtaDefault: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Delimitador archivo .txt
            </label>
            <select
              value={config.txtDelimiter}
              onChange={(e) =>
                setConfig({
                  ...config,
                  txtDelimiter: e.target.value as ProcessingConfig["txtDelimiter"],
                })
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            >
              <option value={"\t"}>Tabulador (Tab) — Estándar CAC</option>
              <option value=";">Punto y coma (;)</option>
              <option value=",">Coma (,)</option>
              <option value="|">Barra vertical (|)</option>
            </select>
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={config.includeTxtHeader}
                onChange={(e) =>
                  setConfig({ ...config, includeTxtHeader: e.target.checked })
                }
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Incluir encabezados en .txt
            </label>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            disabled={!excelFile || (!excelOnlyMode && !csvFile) || isProcessing}
            onClick={handleProcess}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Play className="h-4 w-4" />
            {isProcessing ? "Procesando..." : "Procesar y Generar Archivos"}
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {/* Step 3: Results & Downloads */}
      {result && (
        <section className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Actualizados</div>
              <div className="mt-1 text-2xl font-bold text-blue-700">
                {result.stats.updatedCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Nuevos Agregados</div>
              <div className="mt-1 text-2xl font-bold text-emerald-700">
                {result.stats.appendedCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Conservados</div>
              <div className="mt-1 text-2xl font-bold text-slate-700">
                {result.stats.preservedCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Omitidos (No HTA/DM)</div>
              <div className="mt-1 text-2xl font-bold text-amber-700">
                {result.stats.skippedIneligibleCount}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="text-xs text-amber-800">Adv. NOVIT (23-26)</div>
              <div className="mt-1 text-2xl font-bold text-amber-900">
                {result.stats.novitWarningsCount}
              </div>
            </div>
            <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-4">
              <div className="text-xs text-purple-800">Adv. EXISTE (27)</div>
              <div className="mt-1 text-2xl font-bold text-purple-900">
                {result.stats.existeWarningsCount}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Filas Salida</div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {result.stats.totalOutputRows}
              </div>
            </div>
          </div>

          {/* Download Buttons */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span className="mr-auto text-sm font-medium text-emerald-950">
              Archivos listos para descargar ({result.headers.length} columnas
              oficiales CAC, columna F eliminada):
            </span>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob([result.xlsxBuffer], {
                    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                  }),
                  `${result.baseFilename}.xlsx`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              Descargar .xlsx
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob([result.txtContent], {
                    type: "text/plain;charset=utf-8",
                  }),
                  `${result.baseFilename}.txt`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-900"
            >
              <FileText className="h-4 w-4" />
              Descargar .txt
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob([result.txtZipBuffer], {
                    type: "application/zip",
                  }),
                  `${result.baseFilename}.zip`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <FileArchive className="h-4 w-4" />
              Descargar .txt (.zip)
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob(["\uFEFF" + result.manifestText], {
                    type: "text/plain;charset=utf-8",
                  }),
                  `${result.baseFilename}_MANIFEST_LOG.txt`
                )
              }
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Descargar Manifest Log
            </button>
          </div>

          {/* Manifest Log Viewer */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Registro de Auditoría (Manifest Log)
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar documento o nombre..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="mb-4 flex flex-wrap gap-2">
              {(
                [
                  ["ALL", "Todos"],
                  ["WARNINGS", "Adv. NOVIT (23-26)"],
                  ["EXISTE", "Adv. EXISTE (27)"],
                  ["UPDATED", "Actualizados"],
                  ["APPENDED", "Agregados"],
                  ["PRESERVED", "Conservados"],
                  ["SKIPPED_INELIGIBLE", "Omitidos"],
                ] as [LogFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLogFilter(key)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    logFilter === key
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {filteredManifest.slice(0, 200).map((entry, idx) => (
                <div
                  key={`${entry.documento}-${idx}`}
                  className="rounded-lg border border-slate-200 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 font-semibold ${statusBadge(
                        entry.status
                      )}`}
                    >
                      {entry.status}
                    </span>
                    {entry.hasVitalsWarning && (
                      <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-100 px-2 py-0.5 font-semibold text-amber-900">
                        <AlertTriangle className="h-3 w-3" />
                        NOVIT
                      </span>
                    )}
                    {entry.hasExamenesWarning && (
                      <span className="inline-flex items-center gap-1 rounded border border-purple-300 bg-purple-100 px-2 py-0.5 font-semibold text-purple-900">
                        <AlertTriangle className="h-3 w-3" />
                        CAMPO 27: EXISTE
                      </span>
                    )}
                    <span className="font-mono font-semibold text-slate-800">
                      {entry.documento}
                    </span>
                    <span className="text-slate-700">{entry.nombre}</span>
                  </div>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-slate-600">
                    {entry.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              ))}
              {filteredManifest.length > 200 && (
                <p className="py-2 text-center text-xs text-slate-500">
                  Mostrando los primeros 200 de {filteredManifest.length}{" "}
                  registros. Descarga el Manifest Log completo para ver todos.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
