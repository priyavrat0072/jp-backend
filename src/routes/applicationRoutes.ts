import { Router } from "express";
import {
    applyToJob,
    getMyApplications,
    getJobApplications,
    updateApplicationStatus,
    WithdrawApplication
} from "../controllers/applicationController.js"

import { protect , authorize } from "../middleware/authMiddleware.js";
import { uploadResumeFile } from "../middleware/uploadMiddleware.js";

const router = Router()

router.get("/me" , protect , authorize("seeker") ,getMyApplications);
router.get("/job/:jobId", protect , authorize("employer"), getJobApplications)
router.post(
    "/:jobId",
    protect,
    authorize("seeker"),
    uploadResumeFile.single("resume"),
    applyToJob
)
router.put(
    "/:id/status",
    protect,
    authorize("employer"),
    updateApplicationStatus
);
router.delete("/:id",protect,authorize("seeker"), WithdrawApplication)
export default router


