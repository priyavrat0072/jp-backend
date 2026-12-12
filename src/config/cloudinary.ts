import { v2 as cloudinary , UploadApiResponse } from "cloudinary";
import { AppError } from "../middleware/errorMiddleware.js";

interface UploadOptions{
    buffer : Buffer;
    folder : string;
    resourceType ?: "image" | "auto"
}

export const uploadToCloudinary = ({
    buffer,
    folder,
    resourceType = "image",
}:UploadOptions): Promise<UploadApiResponse> =>{
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME
    const apiKey = process.env.CLOUDINARY_API_KEY
    const apiSecret = process.env.CLOUDINARY_API_SECRET

    if(!cloudName || !apiKey || !apiSecret){
        throw new AppError("Cloudinary credentials are not defined in .env")
    }

    cloudinary.config({
        cloud_name :cloudName,
        api_key : apiKey,
        api_secret : apiSecret
    })

    return new Promise((resolve ,rejects)=>{
        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type : resourceType,
            },
            (error , result)=>{
                if(error || !result){
                    return rejects(error || new Error("Cloudinary upload failed"))
                }
                resolve(result)
            }
        )
        stream.end(buffer)
    })
}