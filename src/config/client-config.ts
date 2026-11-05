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

const rawDataSource = (import.meta.env.VITE_DATA_SOURCE || 'demo').toLowerCase().trim()
const dataSource: DataSourceMode = rawDataSource === 'sheets' ? 'sheets' : 'demo'
const scriptUrl = (import.meta.env.VITE_SCRIPT_URL || '').trim()

export const clientConfig: ClientConfig = {
  dataSource,
  scriptUrl,
}

export function isSheetsMode(): boolean {
  return clientConfig.dataSource === 'sheets' && Boolean(clientConfig.scriptUrl)
}

export function isDemoMode(): boolean {
  return !isSheetsMode()
}
