import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { HttpError } from "../errors/HttpError.js";
import type { TokenPayload } from "../interfaces/token.js";

// Vérifie l'access token (header "Authorization: Bearer <token>").
// Token expiré -> 401 TOKEN_EXPIRED : le front appelle alors POST /auth/refresh pour en regénérer un.
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new HttpError(401, "UNAUTHORIZED", "Authentification requise."));
  }

  try {
    const payload = jwt.verify(header.slice(7), process.env.AUTH_SECRET!) as TokenPayload;
    res.locals.userId = payload.id;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return next(new HttpError(401, "TOKEN_EXPIRED", "Le token d'accès a expiré."));
    }
    next(new HttpError(401, "UNAUTHORIZED", "Token d'accès invalide."));
  }
}
