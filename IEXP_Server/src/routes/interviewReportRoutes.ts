import { Router } from "express";

import { protect } from "../middleware/authMiddleware.js";
import { reportRetryLimiter } from "../middleware/rateLimitMiddleware.js";

import {
  getInterviewReport,
  getInterviewReportStatusController,
  retryInterviewReportGenerationController,
  getInterviewTranscriptController,
} from "../controllers/interviewReportController.js";

const router = Router();

router.get(
  "/:id/report",
  protect,
  getInterviewReport
);

router.get(
  "/:id/transcript",
  protect,
  getInterviewTranscriptController
);

router.get(
  "/:id/report-status",
  protect,
  getInterviewReportStatusController
);

router.post(
  "/:id/report/retry",
  protect,
  reportRetryLimiter,
  retryInterviewReportGenerationController
);

export default router;
