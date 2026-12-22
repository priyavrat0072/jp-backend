import { Router } from "express";
import {
    getMyProfile,
    updateProfile,
    uploadAvatar,
    uploadResume,
    getUserById,
    deleteResume
} from "../controllers/userController.js"

import {protect , authorize} from "../middleware/authMiddleware.js"
import { uploadImage , uploadResumeFile } from "../middleware/uploadMiddleware.js";

const router = Router();

router.get("/profile",protect , getMyProfile)
router.put("/profile",protect, updateProfile)
router.put("/avatar", protect , uploadImage.single("avatar"), uploadAvatar);
router.put(
    "/resume",
    protect,
    authorize("seeker"),
    uploadResumeFile.single("resume"),
    uploadResume
);
router.delete("/resume", protect, authorize("seeker"), deleteResume);
router.get("/:id",getUserById)

export default router;