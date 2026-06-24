import axios from "axios";

/**
 * getServerIP()
 * In a browser: use the current hostname (works when opened via http://192.168.1.5:5173)
 * In Capacitor APK: hostname is 'localhost', so use the user-configured server IP
 */
function getServerIP() {
  const hostname = window.location.hostname;
  return hostname || "localhost";
}

export function getAPIUrl() {
  return `http://${getServerIP()}:5000`;
}

export const api = axios.create({
  baseURL: getAPIUrl(),
});

// Re-read server IP on every request (in case user changes it)
api.interceptors.request.use((config) => {
  config.baseURL = getAPIUrl();
  const activeStore = localStorage.getItem("pd_store") || "Persian Qureshi Mandi - Kochi (HQ)";
  config.headers["x-store-name"] = activeStore;
  return config;
});

export default api;
