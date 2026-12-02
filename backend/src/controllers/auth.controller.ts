import type { NextFunction, Request, Response } from "express";
import { authService } from "../services/auth.service.js";
import { z } from "zod";
import { authSchema } from "../schemas/auth.schema.js";


async function registerController(req: Request, res: Response) {
    try {
        const { email, password } = authSchema.registerSchema.parse(req.body);

        const newUser = await authService.register(email, password);
        res.status(201).json(newUser);
    }
    catch (error: any) {
        switch (error) {
            case "User already exists":
                res.status(409).json({ error: error.message });
                break;
            case z.ZodError:
                res.status(400).json({ error: error.errors });
                break;
            default:
                res.status(500).json({ error: "Internal server error" });
        }
    }
}

async function loginController(req: Request, res: Response) {
    try {
        const { email, password } = authSchema.registerSchema.parse(req.body);
        const user = await authService.login(email, password);
        console.log("User logged in:", user);
        res.status(200).json(user);
    }
    catch (error: any) {
        switch (error) {
            case "User not found":
                res.status(404).json({ error: error.message });
                break;
            case "Invalid password":
                res.status(401).json({ error: error.message });
                break;
            case z.ZodError:
                res.status(400).json({ error: error.errors });
                break;
            default:
                res.status(500).json({ error: "Internal server error" });
        }
    }
}

export const authController = { registerController, loginController };