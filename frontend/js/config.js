// Public API base URL: safe in frontend code. Never put DATABASE_URL or JWT secrets here.
const LOCAL_API = "http://127.0.0.1:8000";
const DEPLOYED_API = "https://YOUR-RENDER-SERVICE.onrender.com"; // TODO: set after deploying the backend

const isLocal = ["localhost", "127.0.0.1"].includes(location.hostname);
export const API_URL = isLocal ? LOCAL_API : DEPLOYED_API;
