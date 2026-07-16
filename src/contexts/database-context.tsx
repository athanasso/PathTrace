import React, { useCallback } from 'react';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';

import { initDatabase } from '@/services/database';

const DB_NAME = 'pathtrace.db';

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const onInit = useCallback(async (db: SQLiteDatabase) => {
    await initDatabase(db);
  }, []);

  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={onInit}>
      {children}
    </SQLiteProvider>
  );
}
