import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import ValidationMiddleware from "../middlewares/ValdiationMiddleware.js";
import { authSchema } from "../schemas/auth.schema.js";

const router = Router();

router.post("/register", ValidationMiddleware.validateBody(authSchema.registerSchema), authController.registerController);
router.post("/login", ValidationMiddleware.validateBody(authSchema.loginSchema), authController.loginController);
router.post("/refresh", ValidationMiddleware.validateBody(authSchema.refreshTokenSchema), authController.refreshTokenController);
router.post("/logout", ValidationMiddleware.validateBody(authSchema.refreshTokenSchema), authController.logoutController);

export default router;
