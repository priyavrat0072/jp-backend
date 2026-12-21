import multer from "multer";
import { AppError } from "./errorMiddleware.js";
import path from "path";

const storage = multer.memoryStorage();
const MAX_FILE_SIZE = 5 * 1024 * 1024; //5 mb

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".doc", ".docx"];
const ALLOWED_RESUME_MIME_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

export const uploadImage = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new AppError("Only JPEG, PNG, and WebP images are allowed", 400));
    }
  },
});

export const uploadResumeFile = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = file.mimetype.toLowerCase();

    const isValidExt = ALLOWED_RESUME_EXTENSIONS.includes(ext);
    const isValidMime =
      ALLOWED_RESUME_MIME_TYPES.includes(mime) ||
      mime === "application/octet-stream";

    if (isValidExt && isValidMime) {
      cb(null, true);
    } else {
      cb(
        new AppError(
          "Only PDF, DOC, and DOCX files are allowed for resume",
          400
        )
      );
    }
  },
});
