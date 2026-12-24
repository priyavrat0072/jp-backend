import { Router } from "express";
import {
    createJob,
    getAllJobs,
    getMyJobs,
    getRecommendedJobs,
    getJobById,
    updateJob,
    deleteJob
}from "../controllers/jobController.js"

import { protect , authorize } from "../middleware/authMiddleware.js";

const router = Router()
router.get("/",getAllJobs)
router.post("/",protect,authorize("employer"),createJob)
router.get("/me",protect,authorize("employer"),getMyJobs)
router.get("/recommendations", protect, authorize("seeker"), getRecommendedJobs);
router.get("/:id",getJobById)
router.put("/:id",protect,authorize("employer"),updateJob);
router.delete("/:id",protect,authorize("employer"),deleteJob)

export default router