import { Router } from "express";

import {
  registerUser,
  loginUser,
  googleLoginUser,
  getCurrentUser,
} from "../controllers/authController.js";

import { protect } from "../middleware/authMiddleware.js";
import { authLimiter } from "../middleware/rateLimitMiddleware.js";

const router = Router();

router.post("/register", authLimiter, registerUser);

router.post("/login", authLimiter, loginUser);

router.post("/google", authLimiter, googleLoginUser);

router.get("/me", protect, getCurrentUser);

export default router;