import type { Request, Response } from "express";
import { authService } from "../services/auth.service.js";

// Le body est déjà validé par ValidationMiddleware ; les erreurs sont gérées par errorMiddleware (Express 5 relaie les rejets async)
async function registerController(req: Request, res: Response) {
    const { email, password } = req.body;
    const newUser = await authService.register(email, password);
    res.status(201).json(newUser);
}

async function loginController(req: Request, res: Response) {
    const { email, password } = req.body;
    const user = await authService.login(email, password);
    res.status(200).json(user);
}

async function refreshTokenController(req: Request, res: Response) {
    const { refreshToken } = req.body;
    const newAccessToken = await authService.refreshToken(refreshToken);
    res.status(200).json({ accessToken: newAccessToken });
}

async function logoutController(req: Request, res: Response) {
    const { refreshToken } = req.body;
    await authService.logout(refreshToken);
    res.status(204).send();
}

export const authController = { registerController, loginController, refreshTokenController, logoutController };
