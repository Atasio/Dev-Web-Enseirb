import axios from "axios";

// Instance dédiée aux routes /api/auth : sans intercepteurs, pour éviter toute boucle de refresh
export const authApi = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL ?? "http://localhost:3000/api"}/auth`,
  timeout: 10000,
});
