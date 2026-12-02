import axios from "axios";

// Extrait un message lisible d'une erreur renvoyée par l'API
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const apiError = err.response?.data?.error;
    if (apiError?.details?.length) return apiError.details.map((d: { message: string }) => d.message).join(" ");
    if (apiError?.message) return apiError.message;
    if (!err.response) return "Impossible de joindre le serveur.";
  }
  return "Une erreur est survenue.";
}
