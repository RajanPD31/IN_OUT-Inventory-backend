import express from "express";

import { login, logout, me } from "../controllers/authController.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import {
  loginAccountLimiter,
  loginIpLimiter,
  noStore,
} from "../middleware/securityMiddleware.js";
import validateRequest from "../middleware/validateRequest.js";
import { loginSchema } from "../validators/authValidator.js";

const router = express.Router();

router.use(noStore);

router.post(
  "/login",
  loginIpLimiter,
  loginAccountLimiter,
  validateRequest({ body: loginSchema }),
  login
);

router.get("/me", requireAdmin, me);

// Clearing the cookie is always safe, so an expired session can still log out.
router.post("/logout", logout);

export default router;
