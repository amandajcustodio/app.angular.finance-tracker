export const API_BASE = '/api';

/** Chaves de localStorage — apenas preferências de interface, nunca dados financeiros. */
export const STORAGE_KEYS = {
  legacyStore: 'financeflow.store',
  legacyUser: 'financeflow.authUserId',
  legacyVersion: 'financeflow.version',
  sidebarCollapsed: 'financeflow.sidebarCollapsed',
  theme: 'financeflow.theme', // também lido por public/theme-init.js
  holderFilter: 'financeflow.holderFilter',
} as const;

export const PAGE_SIZE = 10;
