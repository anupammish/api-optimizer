import { useState, useRef, useCallback } from "react";

// Global cache and inflight tracker
const cache = {};
const inflight = {};
let globalDefaults = {
  cacheTime: 300000, // 5 min
  retries: 0,
  throttleTime: 0,
  debug: false,
};

// Utility to generate cache keys from array/string
const generateKey = (key) => (Array.isArray(key) ? JSON.stringify(key) : key);

// Allow setting global defaults
export const setApiOptimizerDefaults = (defaults) => {
  globalDefaults = { ...globalDefaults, ...defaults };
};

/**
 * useApiOptimizer (manual mode)
 * Fetches API **only when refetch() is called**
 */
export function useApiOptimizer(key, fetcher, options = {}) {
  const {
    retries = globalDefaults.retries,
    cacheTime = globalDefaults.cacheTime,
    throttleTime = globalDefaults.throttleTime,
    debug = globalDefaults.debug,
  } = options;

  const cacheKey = generateKey(key);

  const [data, setData] = useState(() =>
    cache[cacheKey] ? cache[cacheKey].data : null
  );
  const [loading, setLoading] = useState(false); // no auto-fetch
  const [error, setError] = useState(null);

  const retryCount = useRef(0);
  const lastCallTime = useRef(0);
  const controllerRef = useRef(null);

  // Clear cache manually
  const clearCache = useCallback(() => {
    if (debug)
      console.log(`[API Optimizer] Cache cleared for key: ${cacheKey}`);
    delete cache[cacheKey];
  }, [cacheKey, debug]);

  // Manual fetch function
  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);

    const now = Date.now();

    // Throttle requests
    if (throttleTime && now - lastCallTime.current < throttleTime) {
      if (debug)
        console.log(`[API Optimizer] Throttled request for key: ${cacheKey}`);
      return;
    }
    lastCallTime.current = now;

    // Return cached data if valid
    if (cache[cacheKey] && now - cache[cacheKey].timestamp < cacheTime) {
      if (debug) console.log(`[API Optimizer] Cache hit for key: ${cacheKey}`);
      setData(cache[cacheKey].data);
      setLoading(false);
      return cache[cacheKey].data;
    }

    // Avoid duplicate inflight requests
    if (inflight[cacheKey]) {
      if (debug)
        console.log(
          `[API Optimizer] Awaiting inflight request for key: ${cacheKey}`
        );
      try {
        const result = await inflight[cacheKey];
        setData(result);
        setLoading(false);
        return result;
      } catch (err) {
        setError(err);
        setLoading(false);
        return;
      }
    }

    // Setup AbortController for cancellation
    if (controllerRef.current) controllerRef.current.abort();
    controllerRef.current = new AbortController();
    const signal = controllerRef.current.signal;

    // Create inflight promise
    inflight[cacheKey] = (async () => {
      while (retryCount.current <= retries) {
        try {
          const result = await fetcher({ signal });
          cache[cacheKey] = { timestamp: Date.now(), data: result };
          setData(result);
          setLoading(false);
          delete inflight[cacheKey];
          if (debug)
            console.log(`[API Optimizer] Fetched and cached key: ${cacheKey}`);
          retryCount.current = 0;
          return result;
        } catch (err) {
          retryCount.current += 1;
          if (debug)
            console.log(
              `[API Optimizer] Retry ${retryCount.current}/${retries} for key: ${cacheKey}`
            );
          if (retryCount.current > retries) {
            setError(err);
            setLoading(false);
            delete inflight[cacheKey];
            return;
          }
        }
      }
    })();

    return await inflight[cacheKey];
  }, [cacheKey, fetcher, cacheTime, throttleTime, retries, debug]);

  return { data, loading, error, refetch, clearCache };
}
