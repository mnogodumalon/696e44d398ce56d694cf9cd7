// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export interface Mitarbeiter {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    mitarbeiternummer?: string;
    email?: string;
    telefon?: string;
    vorname?: string;
    nachname?: string;
  };
}

export interface Schichtvorlagen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    schichtname?: string;
    startzeit?: string;
    endzeit?: string;
    beschreibung?: string;
  };
}

export interface Verfuegbarkeit {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    mitarbeiter?: string; // applookup -> URL zu 'Mitarbeiter' Record
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    verfuegbarkeitsstatus?: 'verfuegbar' | 'nicht_verfuegbar' | 'eingeschraenkt_verfuegbar';
    notizen?: string;
  };
}

export interface Schichtzuweisungen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    mitarbeiter?: string; // applookup -> URL zu 'Mitarbeiter' Record
    schichtvorlage?: string; // applookup -> URL zu 'Schichtvorlagen' Record
    datum?: string; // Format: YYYY-MM-DD oder ISO String
    tatsaechliche_startzeit?: string;
    tatsaechliche_endzeit?: string;
    notizen?: string;
  };
}

export const APP_IDS = {
  MITARBEITER: '696e44b39fc438097ef3e0af',
  SCHICHTVORLAGEN: '696e44b8c41f7a1af8b14855',
  VERFUEGBARKEIT: '696e44b87934feb2c72308ed',
  SCHICHTZUWEISUNGEN: '696e44b9fe23308b597508ca',
} as const;

// Helper Types for creating new records
export type CreateMitarbeiter = Mitarbeiter['fields'];
export type CreateSchichtvorlagen = Schichtvorlagen['fields'];
export type CreateVerfuegbarkeit = Verfuegbarkeit['fields'];
export type CreateSchichtzuweisungen = Schichtzuweisungen['fields'];