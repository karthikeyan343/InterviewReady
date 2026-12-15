import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import type { AuthRequest } from "./authMiddleware.js";

const getUserOrIpKey = (req: Request): string => {
  const authReq = req as AuthRequest;
  if (authReq.userId) {
    return `user:${authReq.userId}`;
  }
  return `ip:${ipKeyGenerator(req.ip || req.socket.remoteAddress || "unknown")}`;
};

const getGeneralApiKey = (req: Request): string => {
  const authHeader = req.headers.authorization;
  const jwtSecret = process.env.JWT_SECRET;
  if (authHeader && authHeader.startsWith("Bearer ") && jwtSecret) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, jwtSecret);
      if (
        typeof decoded !== "string" &&
        decoded.userId &&
        mongoose.Types.ObjectId.isValid(decoded.userId)
      ) {
        return `user:${decoded.userId}`;
      }
    } catch {
      // Invalid/expired token falls back to IP-based rate limit
    }
  }
  return `ip:${ipKeyGenerator(req.ip || req.socket.remoteAddress || "unknown")}`;
};

export const apiGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  keyGenerator: getGeneralApiKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  message: {
    message: "Too many requests. Please slow down and try again shortly.",
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

export const liveTokenLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many live interview session requests. Please wait a moment and try again.",
  },
});

export const reportRetryLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 5,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many report generation retry requests. Please wait before retrying.",
  },
});

export const resumeUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: getUserOrIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Too many resume upload attempts. Please wait a few minutes before uploading again.",
  },
});
