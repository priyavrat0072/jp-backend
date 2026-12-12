import multer from "multer"
import { AppError } from "./errorMiddleware.js"

const storage = multer.memoryStorage()
const MAX_FILE_SIZE = 5*1024*1024  //5 mb

export const uploadImage = multer({
    storage,
    limits :{fileSize : MAX_FILE_SIZE},
    fileFilter:(_req,file,cb)=>{
        const allowed = ["image/jpeg", "image/png", "image/webp"];
        if(allowed.includes(file.mimetype)){
            cb(null,true);
        }else{
            cb(new AppError("only JPEG ,PNG ,and WebP image are allowed",400))
        }
    }
})

export const uploadResumeFile = multer({
    storage,
    limits:{fileSize : MAX_FILE_SIZE},
    fileFilter:(_req,file,cb)=>{
        if(file.mimetype === "application/pdf"){
            cb(null , true);
        }else{
            cb(new AppError("Only PDF files are allowed for resume",400))
        }
    }
})