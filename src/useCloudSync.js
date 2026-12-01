import { useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';

const DOC_PATH = ['dashboards', 'zona_fq_nov_2026'];

export function useCloudSync({
  config,
  setConfig,
  records,
  setRecords,
  eventsMap,
  setEventsMap,
  initialConfig,
  storesCatalog,
  storageKey,
}) {
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'synced' | 'saving' | 'error'
  const hasLoadedCloudRef = useRef(false);
  const lastSyncedJsonRef = useRef('');

  // 1. Escuchar cambios en tiempo real desde Firestore
  useEffect(() => {
    const docRef = doc(db, ...DOC_PATH);

    const unsubscribe = onSnapshot(
      docRef,
      async (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          const nextConfig = data.config
            ? {
                ...initialConfig,
                ...data.config,
                storeNames: {
                  ...initialConfig.storeNames,
                  ...(data.config.storeNames || {}),
                },
              }
            : config;

          const hasValidStores =
            data.records?.stores &&
            storesCatalog.every((s) => data.records.stores[s.id]?.length === 30);

          const nextRecords = hasValidStores ? data.records : records;
          const nextEvents = data.eventsMap || {};

          const incomingJson = JSON.stringify({
            config: nextConfig,
            records: nextRecords,
            eventsMap: nextEvents,
          });

          if (incomingJson !== lastSyncedJsonRef.current) {
            lastSyncedJsonRef.current = incomingJson;
            setConfig(nextConfig);
            setRecords(nextRecords);
            setEventsMap(nextEvents);
            try {
              localStorage.setItem(storageKey, incomingJson);
            } catch (e) {}
          }

          hasLoadedCloudRef.current = true;
          setSyncStatus('synced');
        } else {
          // Primera vez: inicializar el documento en Firestore con los datos base
          const seedPayload = { config, records, eventsMap };
          const seedJson = JSON.stringify(seedPayload);
          lastSyncedJsonRef.current = seedJson;
          try {
            await setDoc(docRef, {
              ...seedPayload,
              updatedAt: new Date().toISOString(),
            });
            hasLoadedCloudRef.current = true;
            setSyncStatus('synced');
          } catch (err) {
            console.error('Error inicializando Firestore:', err);
            setSyncStatus('error');
          }
        }
      },
      (error) => {
        console.error('Error de conexión Firestore:', error);
        setSyncStatus('error');
      }
    );

    return () => unsubscribe();
  }, []);

  // 2. Guardar cambios locales hacia Firestore (con debounce de 700 ms)
  useEffect(() => {
    if (!hasLoadedCloudRef.current) return;

    const currentJson = JSON.stringify({ config, records, eventsMap });
    if (currentJson === lastSyncedJsonRef.current) return;

    setSyncStatus('saving');
    const timer = setTimeout(async () => {
      try {
        const docRef = doc(db, ...DOC_PATH);
        lastSyncedJsonRef.current = currentJson;
        await setDoc(
          docRef,
          {
            config,
            records,
            eventsMap,
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        try {
          localStorage.setItem(storageKey, currentJson);
        } catch (e) {}
        setSyncStatus('synced');
      } catch (err) {
        console.error('Error guardando en Firestore:', err);
        setSyncStatus('error');
      }
    }, 700);

    return () => clearTimeout(timer);
  }, [config, records, eventsMap]);

  return syncStatus;
}
