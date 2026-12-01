import { useState, useEffect, useRef, useCallback } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import {
  STORAGE_KEY_PREFIX,
  INITIAL_CONFIG,
  getEffectiveStores,
  getPeriodKey,
  createEmptyStoreRecords,
  normalizeStoreRecords,
} from './data';

const FIRESTORE_COLLECTION = 'zona_fq_q_dashboard';
const GLOBAL_DOC_ID = 'global_config';

function formatFirebaseError(err) {
  const code = err?.code || '';
  const rawMsg = err?.message || 'Error desconocido de Firebase';

  if (code === 'permission-denied' || rawMsg.includes('Missing or insufficient permissions')) {
    return {
      code: 'permission-denied',
      short: 'Permiso denegado en Firestore',
      detail:
        'Las reglas de seguridad de Cloud Firestore están bloqueando la lectura/escritura (o expiró el modo prueba de 30 días).',
    };
  }
  if (code === 'not-found' || rawMsg.includes('NOT_FOUND')) {
    return {
      code: 'not-found',
      short: 'Base Firestore no creada',
      detail:
        'Aún no se ha creado la base de datos Cloud Firestore en tu proyecto de Firebase Console.',
    };
  }
  if (code === 'unavailable' || rawMsg.includes('offline')) {
    return {
      code: 'unavailable',
      short: 'Sin respuesta de servidor Firebase',
      detail:
        'No se pudo alcanzar el servidor de Firestore. Verifica tu internet o bloqueadores de red.',
    };
  }
  return {
    code: code || 'unknown',
    short: 'Error de conexión Firebase',
    detail: rawMsg,
  };
}

function extractGlobalConfig(cfg) {
  const effectiveStores = getEffectiveStores(cfg);
  const storeNames = {};
  const storeCanals = {};

  effectiveStores.forEach((st) => {
    storeNames[st.id] = st.name;
    storeCanals[st.id] = st.canal;
  });

  return {
    zoneCode: cfg.zoneCode || INITIAL_CONFIG.zoneCode,
    zoneName: cfg.zoneName || INITIAL_CONFIG.zoneName,
    channel: cfg.channel || INITIAL_CONFIG.channel,
    leader: cfg.leader || INITIAL_CONFIG.leader,
    targetConversion: Number(cfg.targetConversion) || INITIAL_CONFIG.targetConversion,
    targetAPF: Number(cfg.targetAPF) || INITIAL_CONFIG.targetAPF,
    targetPPF: Number(cfg.targetPPF) || INITIAL_CONFIG.targetPPF,
    storesList: effectiveStores,
    storeNames,
    storeCanals,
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
  const [syncStatus, setSyncStatus] = useState('connecting');
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [syncError, setSyncError] = useState(null);
  const [authAttempted, setAuthAttempted] = useState(false);

  const clientIdRef = useRef(
    `dev_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`
  );

  const periodKey = getPeriodKey(config.year, config.monthNum);
  const localPeriodStorageKey = `${STORAGE_KEY_PREFIX}_${periodKey}`;
  const localGlobalStorageKey = `${STORAGE_KEY_PREFIX}_global`;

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

  // Intentar sesión anónima silenciosa por si las reglas de Firestore piden request.auth != null
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const authMod = await import('firebase/auth');
        const auth = authMod.getAuth();
        if (!auth.currentUser) {
          await authMod.signInAnonymously(auth);
        }
      } catch (e) {
        // Si Authentication anónimo no está habilitado, continuamos directo con Firestore
      } finally {
        if (!cancelled) setAuthAttempted(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Monitor de red del navegador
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
    if (!authAttempted) return;
    if (!db) {
      setSyncStatus('error');
      setSyncError({
        code: 'no-db',
        short: 'Firebase no inicializado',
        detail: 'Revisa las variables de configuración en src/firebase.js.',
      });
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
              setSyncError(formatFirebaseError(err));
            });
        }
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(formatFirebaseError(err));
      }
    );

    return () => unsubscribe();
  }, [authAttempted, setConfig, localGlobalStorageKey]);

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
          setSyncError(formatFirebaseError(err));
        });
    }, 500);

    return () => clearTimeout(timer);
  }, [currentGlobalHash, currentGlobalObj, localGlobalStorageKey]);

  // ============================================================================
  // 3. SUSCRIPCIÓN EN TIEMPO REAL AL MES ACTIVO (PERIODO YYYY_MM)
  // ============================================================================
  useEffect(() => {
    if (!authAttempted || !db) return;

    const activeYear = Number(config.year) || 2026;
    const activeMonth = Number(config.monthNum) || 11;
    const activePeriodKey = getPeriodKey(activeYear, activeMonth);
    const activeStorageKey = `${STORAGE_KEY_PREFIX}_${activePeriodKey}`;
    const activeStoresList = getEffectiveStores(latestDataRef.current.config);

    periodReadyRef.current = false;
    setSyncStatus((prev) => (prev === 'offline' ? 'offline' : 'connecting'));

    try {
      const cachedRaw = localStorage.getItem(activeStorageKey);
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        const normRecs = normalizeStoreRecords(
          parsed.records,
          activeYear,
          activeMonth,
          activeStoresList
        );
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
        const emptyRecs = createEmptyStoreRecords(
          activeYear,
          activeMonth,
          activeStoresList
        );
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
        const currentStoresList = getEffectiveStores(latestDataRef.current.config);

        if (snapshot.exists()) {
          const data = snapshot.data();
          const normRecs = normalizeStoreRecords(
            data.records,
            activeYear,
            activeMonth,
            currentStoresList
          );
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
          const freshRecords = normalizeStoreRecords(
            latestDataRef.current.records,
            activeYear,
            activeMonth,
            currentStoresList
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
                storesCount: currentStoresList.length,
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
              setSyncError(formatFirebaseError(err));
            });
        }
      },
      (err) => {
        setSyncStatus('error');
        setSyncError(formatFirebaseError(err));
      }
    );

    return () => unsubscribe();
  }, [authAttempted, config.year, config.monthNum, setRecords, setEventsMap, setConfig]);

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
          setSyncError(formatFirebaseError(err));
        });
    }, 550);

    return () => clearTimeout(timer);
  }, [
    currentPeriodHash,
    periodKey,
    localPeriodStorageKey,
    config.year,
    config.monthNum,
  ]);

  // Sincronización manual inmediata (también usado al guardar tiendas en Parámetros)
  const forceSyncNow = useCallback(async () => {
    const snap = latestDataRef.current;
    const gConfig = extractGlobalConfig(snap.config);
    const pPayload = {
      year: Number(snap.year) || 2026,
      monthNum: Number(snap.monthNum) || 11,
      records: snap.records,
      eventsMap: snap.eventsMap || {},
      holidays: Array.isArray(snap.config.holidays) ? snap.config.holidays : [],
    };

    try {
      localStorage.setItem(localGlobalStorageKey, stableHash(gConfig));
      localStorage.setItem(
        `${STORAGE_KEY_PREFIX}_${snap.periodKey}`,
        stableHash({
          records: pPayload.records,
          eventsMap: pPayload.eventsMap,
          holidays: pPayload.holidays,
        })
      );
    } catch (e) {}

    if (!db) return false;

    try {
      setSyncStatus('saving');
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
      setSyncError(formatFirebaseError(err));
      return false;
    }
  }, [localGlobalStorageKey]);

  return {
    syncStatus,
    lastSyncTime,
    syncError,
    forceSyncNow,
  };
}
