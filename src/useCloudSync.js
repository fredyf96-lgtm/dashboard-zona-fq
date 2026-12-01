import { useState, useEffect, useRef, useCallback } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import {
  STORAGE_KEY_PREFIX,
  INITIAL_CONFIG,
  STORES_CATALOG,
  getPeriodKey,
  createEmptyStoreRecords,
  normalizeStoreRecords,
} from './data';

const FIRESTORE_COLLECTION = 'zona_fq_q_dashboard';
const GLOBAL_DOC_ID = 'global_config';

function extractGlobalConfig(cfg) {
  return {
    zoneCode: cfg.zoneCode || INITIAL_CONFIG.zoneCode,
    zoneName: cfg.zoneName || INITIAL_CONFIG.zoneName,
    channel: cfg.channel || INITIAL_CONFIG.channel,
    leader: cfg.leader || INITIAL_CONFIG.leader,
    targetConversion: Number(cfg.targetConversion) || INITIAL_CONFIG.targetConversion,
    targetAPF: Number(cfg.targetAPF) || INITIAL_CONFIG.targetAPF,
    targetPPF: Number(cfg.targetPPF) || INITIAL_CONFIG.targetPPF,
    storeNames: {
      ...INITIAL_CONFIG.storeNames,
      ...(cfg.storeNames || {}),
    },
    storeCanals: {
      ...INITIAL_CONFIG.storeCanals,
      ...(cfg.storeCanals || {}),
    },
  };
}

function stableHash(obj) {
  try {
    return JSON.stringify(obj);
  } catch (e) {
    return '';
  }
}

export function useCloudSync({
  config,
  setConfig,
  records,
  setRecords,
  eventsMap,
  setEventsMap,
}) {
  const [syncStatus, setSyncStatus] = useState('connecting'); // 'connecting' | 'synced' | 'saving' | 'offline' | 'error'
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [syncError, setSyncError] = useState(null);

  const clientIdRef = useRef(
    `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`
  );

  const periodKey = getPeriodKey(config.year, config.monthNum);
  const localPeriodStorageKey = `${STORAGE_KEY_PREFIX}_${periodKey}`;
  const localGlobalStorageKey = `${STORAGE_KEY_PREFIX}_global`;

  // Refs para evitar ciclos infinitos entre onSnapshot y useEffect de guardado
  const globalReadyRef = useRef(false);
  const periodReadyRef = useRef(false);
  const lastGlobalHashRef = useRef('');
  const lastPeriodHashRef = useRef('');
  const skipGlobalWriteRef = useRef(false);
  const skipPeriodWriteRef = useRef(false);

  const latestDataRef = useRef({
    config,
    records,
    eventsMap,
    periodKey,
    year: config.year,
    monthNum: config.monthNum,
  });

  useEffect(() => {
    latestDataRef.current = {
      config,
      records,
      eventsMap,
      periodKey,
      year: config.year,
      monthNum: config.monthNum,
    };
  }, [config, records, eventsMap, periodKey]);

  // Monitor de conexión de red del navegador
  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus((prev) => (prev === 'offline' ? 'connecting' : prev));
    };
    const handleOffline = () => {
      setSyncStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // ============================================================================
  // 1. SUSCRIPCIÓN EN TIEMPO REAL A CONFIGURACIÓN GLOBAL (TIENDAS FQ/Q Y METAS)
  // ============================================================================
  useEffect(() => {
    if (!db) {
      setSyncStatus('error');
      setSyncError('Firebase no inicializado');
      return;
    }

    const globalDocRef = doc(db, FIRESTORE_COLLECTION, GLOBAL_DOC_ID);

    const unsubscribe = onSnapshot(
      globalDocRef,
      (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;

        if (snapshot.exists()) {
          const data = snapshot.data();
          const incomingGlobal = extractGlobalConfig(data);
          const incomingHash = stableHash(incomingGlobal);

          if (data.updatedBy === clientIdRef.current) {
            lastGlobalHashRef.current = incomingHash;
            globalReadyRef.current = true;
            setSyncStatus('synced');
            setSyncError(null);
            return;
          }

          if (incomingHash !== lastGlobalHashRef.current) {
            lastGlobalHashRef.current = incomingHash;
            skipGlobalWriteRef.current = true;
            setConfig((prev) => ({
              ...prev,
              ...incomingGlobal,
            }));
            try {
              localStorage.setItem(localGlobalStorageKey, incomingHash);
            } catch (e) {}
          }

          globalReadyRef.current = true;
          setLastSyncTime(new Date());
          setSyncStatus('synced');
          setSyncError(null);
        } else {
          // Primer arranque: subir configuración global inicial a Firebase
          const initialGlobal = extractGlobalConfig(latestDataRef.current.config);
          const hash = stableHash(initialGlobal);
          lastGlobalHashRef.current = hash;
          globalReadyRef.current = true;

          setDoc(
            globalDocRef,
            JSON.parse(
              JSON.stringify({
                ...initialGlobal,
                updatedBy: clientIdRef.current,
                updatedAt: Date.now(),
              })
            ),
            { merge: true }
          )
            .then(() => {
              setLastSyncTime(new Date());
              setSyncStatus('synced');
              setSyncError(null);
            })
            .catch((err) => {
              setSyncStatus('error');
              setSyncError(err?.message || 'Error de permisos en Firebase');
            });
        }
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err?.message || 'Sin acceso a Firestore');
      }
    );

    return () => unsubscribe();
  }, [setConfig, localGlobalStorageKey]);

  // ============================================================================
  // 2. GUARDADO DE CONFIGURACIÓN GLOBAL CON DEBOUNCE
  // ============================================================================
  const globalConfigHash = useRef('');
  const currentGlobalObj = extractGlobalConfig(config);
  const currentGlobalHash = stableHash(currentGlobalObj);

  useEffect(() => {
    if (globalConfigHash.current === currentGlobalHash) return;
    globalConfigHash.current = currentGlobalHash;

    try {
      localStorage.setItem(localGlobalStorageKey, currentGlobalHash);
    } catch (e) {}

    if (!globalReadyRef.current) return;

    if (skipGlobalWriteRef.current) {
      skipGlobalWriteRef.current = false;
      return;
    }

    if (currentGlobalHash === lastGlobalHashRef.current) return;
    if (!db) return;

    const timer = setTimeout(() => {
      setSyncStatus('saving');
      const globalDocRef = doc(db, FIRESTORE_COLLECTION, GLOBAL_DOC_ID);
      const payload = JSON.parse(
        JSON.stringify({
          ...currentGlobalObj,
          updatedBy: clientIdRef.current,
          updatedAt: Date.now(),
        })
      );

      lastGlobalHashRef.current = currentGlobalHash;

      setDoc(globalDocRef, payload, { merge: true })
        .then(() => {
          setLastSyncTime(new Date());
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err?.message || 'Error guardando configuración');
        });
    }, 650);

    return () => clearTimeout(timer);
  }, [currentGlobalHash, currentGlobalObj, localGlobalStorageKey]);

  // ============================================================================
  // 3. SUSCRIPCIÓN EN TIEMPO REAL AL MES ACTIVO (PERIODO YYYY_MM)
  // ============================================================================
  useEffect(() => {
    if (!db) return;

    const activeYear = Number(config.year) || 2026;
    const activeMonth = Number(config.monthNum) || 11;
    const activePeriodKey = getPeriodKey(activeYear, activeMonth);
    const activeStorageKey = `${STORAGE_KEY_PREFIX}_${activePeriodKey}`;

    periodReadyRef.current = false;
    setSyncStatus((prev) => (prev === 'offline' ? 'offline' : 'connecting'));

    // Cargar caché local instantánea al cambiar de mes
    try {
      const cachedRaw = localStorage.getItem(activeStorageKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        const normRecs = normalizeStoreRecords(parsed.records, activeYear, activeMonth);
        const normEvents = parsed.eventsMap || {};
        const normHolidays = Array.isArray(parsed.holidays) ? parsed.holidays : [];

        skipPeriodWriteRef.current = true;
        setRecords(normRecs);
        setEventsMap(normEvents);
        setConfig((prev) => ({
          ...prev,
          holidays: normHolidays,
        }));
      } else {
        const emptyRecs = createEmptyStoreRecords(activeYear, activeMonth);
        skipPeriodWriteRef.current = true;
        setRecords(emptyRecs);
        setEventsMap({});
      }
    } catch (e) {}

    const periodDocRef = doc(db, FIRESTORE_COLLECTION, `period_${activePeriodKey}`);

    const unsubscribe = onSnapshot(
      periodDocRef,
      (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;

        if (snapshot.exists()) {
          const data = snapshot.data();
          const normRecs = normalizeStoreRecords(data.records, activeYear, activeMonth);
          const normEvents = data.eventsMap || {};
          const normHolidays = Array.isArray(data.holidays)
            ? data.holidays
            : activeYear === 2026 && activeMonth === 11
            ? [2, 16]
            : [];

          const canonicalPayload = {
            records: normRecs,
            eventsMap: normEvents,
            holidays: normHolidays,
          };
          const incomingHash = stableHash(canonicalPayload);

          if (data.updatedBy === clientIdRef.current) {
            lastPeriodHashRef.current = incomingHash;
            periodReadyRef.current = true;
            setSyncStatus('synced');
            setSyncError(null);
            return;
          }

          if (incomingHash !== lastPeriodHashRef.current) {
            lastPeriodHashRef.current = incomingHash;
            skipPeriodWriteRef.current = true;

            setRecords(normRecs);
            setEventsMap(normEvents);
            setConfig((prev) => ({
              ...prev,
              holidays: normHolidays,
            }));

            try {
              localStorage.setItem(activeStorageKey, incomingHash);
            } catch (e) {}
          }

          periodReadyRef.current = true;
          setLastSyncTime(new Date());
          setSyncStatus('synced');
          setSyncError(null);
        } else {
          // El mes aún no existe en la nube: crear base limpia del mes
          const freshRecords = normalizeStoreRecords(
            latestDataRef.current.records,
            activeYear,
            activeMonth
          );
          const freshEvents = latestDataRef.current.eventsMap || {};
          const freshHolidays = Array.isArray(latestDataRef.current.config.holidays)
            ? latestDataRef.current.config.holidays
            : [];

          const canonicalPayload = {
            records: freshRecords,
            eventsMap: freshEvents,
            holidays: freshHolidays,
          };
          const initialHash = stableHash(canonicalPayload);
          lastPeriodHashRef.current = initialHash;
          periodReadyRef.current = true;

          setDoc(
            periodDocRef,
            JSON.parse(
              JSON.stringify({
                year: activeYear,
                monthNum: activeMonth,
                ...canonicalPayload,
                storesCount: STORES_CATALOG.length,
                updatedBy: clientIdRef.current,
                updatedAt: Date.now(),
              })
            ),
            { merge: true }
          )
            .then(() => {
              setLastSyncTime(new Date());
              setSyncStatus('synced');
              setSyncError(null);
            })
            .catch((err) => {
              setSyncStatus('error');
              setSyncError(err?.message || 'Error creando periodo en Firestore');
            });
        }
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(err?.message || 'Error de lectura en Firestore');
      }
    );

    return () => unsubscribe();
  }, [config.year, config.monthNum, setRecords, setEventsMap, setConfig]);

  // ============================================================================
  // 4. GUARDADO AUTOMÁTICO DE VENTAS, PRESUPUESTOS, LY Y EVENTOS DEL MES ACTIVO
  // ============================================================================
  const currentPeriodPayload = {
    records,
    eventsMap,
    holidays: Array.isArray(config.holidays) ? config.holidays : [],
  };
  const currentPeriodHash = stableHash(currentPeriodPayload);

  useEffect(() => {
    try {
      localStorage.setItem(localPeriodStorageKey, currentPeriodHash);
    } catch (e) {}

    if (!periodReadyRef.current) return;

    if (skipPeriodWriteRef.current) {
      skipPeriodWriteRef.current = false;
      return;
    }

    if (currentPeriodHash === lastPeriodHashRef.current) return;
    if (!db) return;

    const targetPeriodKey = periodKey;
    const targetYear = Number(config.year) || 2026;
    const targetMonth = Number(config.monthNum) || 11;

    const timer = setTimeout(() => {
      setSyncStatus('saving');
      const periodDocRef = doc(db, FIRESTORE_COLLECTION, `period_${targetPeriodKey}`);
      const payload = JSON.parse(
        JSON.stringify({
          year: targetYear,
          monthNum: targetMonth,
          ...currentPeriodPayload,
          updatedBy: clientIdRef.current,
          updatedAt: Date.now(),
        })
      );

      lastPeriodHashRef.current = currentPeriodHash;

      setDoc(periodDocRef, payload, { merge: true })
        .then(() => {
          setLastSyncTime(new Date());
          setSyncStatus('synced');
          setSyncError(null);
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(err?.message || 'Error guardando datos en la nube');
        });
    }, 650);

    return () => clearTimeout(timer);
  }, [
    currentPeriodHash,
    periodKey,
    localPeriodStorageKey,
    config.year,
    config.monthNum,
  ]);

  // Función manual de respaldo para forzar sincronización inmediata
  const forceSyncNow = useCallback(async () => {
    if (!db) return false;
    try {
      setSyncStatus('saving');
      const snap = latestDataRef.current;
      const gConfig = extractGlobalConfig(snap.config);
      const pPayload = {
        year: Number(snap.year) || 2026,
        monthNum: Number(snap.monthNum) || 11,
        records: snap.records,
        eventsMap: snap.eventsMap || {},
        holidays: Array.isArray(snap.config.holidays) ? snap.config.holidays : [],
      };

      await Promise.all([
        setDoc(
          doc(db, FIRESTORE_COLLECTION, GLOBAL_DOC_ID),
          JSON.parse(
            JSON.stringify({
              ...gConfig,
              updatedBy: clientIdRef.current,
              updatedAt: Date.now(),
            })
          ),
          { merge: true }
        ),
        setDoc(
          doc(db, FIRESTORE_COLLECTION, `period_${snap.periodKey}`),
          JSON.parse(
            JSON.stringify({
              ...pPayload,
              updatedBy: clientIdRef.current,
              updatedAt: Date.now(),
            })
          ),
          { merge: true }
        ),
      ]);

      lastGlobalHashRef.current = stableHash(gConfig);
      lastPeriodHashRef.current = stableHash({
        records: pPayload.records,
        eventsMap: pPayload.eventsMap,
        holidays: pPayload.holidays,
      });

      setLastSyncTime(new Date());
      setSyncStatus('synced');
      setSyncError(null);
      return true;
    } catch (err) {
      setSyncStatus('error');
      setSyncError(err?.message || 'No se pudo sincronizar');
      return false;
    }
  }, []);

  return {
    syncStatus,
    lastSyncTime,
    syncError,
    forceSyncNow,
  };
}
