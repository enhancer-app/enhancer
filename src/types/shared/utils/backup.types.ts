export type BackupPage<T> = { data: T[] };

export type BatchImportResult = { imported: number; failed: number };

export type BackupPins = { logins: string[]; invalid: number };
