/**
 * ============================================================================
 * Конфигурация источника данных для клиентского сайта
 * ============================================================================
 * Режимы:
 * - 'demo'   : локальные данные / Supabase (демо-режим мастер-шаблона)
 * - 'sheets' : автономный режим работы через Google Apps Script (без Supabase)
 */

export type DataSourceMode = 'demo' | 'sheets'

export interface ClientConfig {
  dataSource: DataSourceMode
  scriptUrl: string
}

// Эталонная ссылка пользователя на рабочий Google Apps Script
export const MASTER_SHEETS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxoX56duGxZu_9W_2TSRTlxHjKKee1wDPy_KfzouVPJ-jE944RDUlrqtfcLGEHusBJ9/exec'

const envObj = (typeof import.meta !== 'undefined' && import.meta.env) || (globalThis as any).process?.env || {}

const rawDataSource = String(envObj.VITE_DATA_SOURCE || 'sheets').toLowerCase().trim()
const rawScriptUrl = String(envObj.VITE_SCRIPT_URL || '').trim()

// Если указан URL скрипта или режим sheets — используем URL скрипта
const scriptUrl = rawScriptUrl || (rawDataSource === 'sheets' ? MASTER_SHEETS_SCRIPT_URL : '')
const dataSource: DataSourceMode = (rawDataSource === 'sheets' || Boolean(scriptUrl)) ? 'sheets' : 'demo'

export const clientConfig: ClientConfig = {
  dataSource,
  scriptUrl,
}

export function setRuntimeScriptUrl(url: string, mode: DataSourceMode = 'sheets'): void {
  clientConfig.scriptUrl = url
  clientConfig.dataSource = mode
}

export function isSheetsMode(): boolean {
  return clientConfig.dataSource === 'sheets' && Boolean(clientConfig.scriptUrl)
}

export function isDemoMode(): boolean {
  return !isSheetsMode()
}
