import { v2 as cloudinary, UploadApiResponse } from "cloudinary";
import { AppError } from "../middleware/errorMiddleware.js";

interface UploadOptions {
  buffer: Buffer;
  folder: string;
  resourceType?: "image" | "raw" | "auto";
  originalName?: string;
}

const configureCloudinary = (): void => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError("Cloudinary credentials are not defined in .env", 500);
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
  });
};

export const uploadToCloudinary = ({
  buffer,
  folder,
  resourceType = "image",
  originalName,
}: UploadOptions): Promise<UploadApiResponse> => {
  configureCloudinary();

  const sanitizedName = originalName?.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        ...(sanitizedName
          ? {
              filename_override: sanitizedName,
              use_filename: true,
              unique_filename: true,
            }
          : {}),
      },
      (error, result) => {
        if (error || !result) {
          return reject(error || new Error("Cloudinary upload failed"));
        }
        resolve(result);
      }
    );

    stream.end(buffer);
  });
};

export const deleteFromCloudinary = async (
  publicId: string,
  resourceType: "image" | "raw" = "image"
): Promise<void> => {
  configureCloudinary();

  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType,
    invalidate: true,
  });

  // Under resourceType: "auto", Cloudinary usually classifies PDFs as "image"
  // and DOC/DOCX as "raw", while destroy() defaults to "image".
  if (result?.result === "not found" && resourceType === "image") {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: "raw",
      invalidate: true,
    });
  }
};