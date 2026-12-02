import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";

class ValidationMiddleware {
    // Valide le body ; en cas d'erreur, la ZodError est transmise au errorMiddleware
    static validateBody(schema: ZodType) {
        return (req: Request, _res: Response, next: NextFunction) => {
            const result = schema.safeParse(req.body);
            if (!result.success) {
                return next(result.error);
            }
            req.body = result.data;
            next();
        };
    }
}

export default ValidationMiddleware;
