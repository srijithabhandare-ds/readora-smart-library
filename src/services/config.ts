export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:8080/api/v1';

/**
 * READORA starts in isolated Demo Mode unless explicitly disabled.
 * Set VITE_DEMO_MODE=false to use the Java Spring Boot REST API.
 */
export const IS_DEMO_MODE: boolean = import.meta.env.VITE_DEMO_MODE !== 'false';
