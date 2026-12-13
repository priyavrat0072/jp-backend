import {Router} from "express"
import {
    createCompany,
    getMyCompany,
    updateCompany,
    uploadCompanyLogo,
    getAllCompanies,
    getCompanyById
}from "../controllers/companyController.js"

import { protect , authorize } from "../middleware/authMiddleware.js"
import { uploadImage } from "../middleware/uploadMiddleware.js"

const router = Router()

router.get("/", getAllCompanies)
router.post("/",protect,authorize("employer"),createCompany)
router.get("/me",protect,authorize("employer"),getMyCompany)
router.put("/me",protect,authorize("employer"),updateCompany)
router.put(
    "/logo",
    protect,
    authorize("employer"),
    uploadImage.single("logo"),
    uploadCompanyLogo
);
router.get("/:id",getCompanyById)
export default router