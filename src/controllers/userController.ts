import { Request, Response, NextFunction } from "express";
import User from "../models/User.js";
import { AppError } from "../middleware/errorMiddleware.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../config/cloudinary.js";

const toCleanString = (value: unknown): string =>
  value === null ? "" : String(value).trim();

// @desc Get current logged-in user's full profile
// @route GET /api/users/profile
// @access Private
export const getMyProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.user?._id).populate("company");
    if (!user) {
      throw new AppError("User not found", 404);
    }
    res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    next(err);
  }
};

// @desc Update user profile details
// @route PUT /api/users/profile
// @access Private
export const updateProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      name,
      phone,
      headline,
      bio,
      location,
      skills,
      experience,
      education,
    } = (req.body ?? {}) as {
      name?: string | null;
      phone?: string | number | null;
      headline?: string | null;
      bio?: string | null;
      location?: string | null;
      skills?: string[] | string | null;
      experience?: string | null;
      education?: string | null;
    };

    const user = await User.findById(req.user?._id);
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (name !== undefined) {
      const trimmedName = toCleanString(name);
      if (!trimmedName) {
        throw new AppError("Name cannot be empty", 400);
      }
      user.name = trimmedName;
    }

    if (phone !== undefined) user.phone = toCleanString(phone);
    if (headline !== undefined) user.headline = toCleanString(headline);
    if (bio !== undefined) user.bio = toCleanString(bio);
    if (location !== undefined) user.location = toCleanString(location);
    if (experience !== undefined) user.experience = toCleanString(experience);
    if (education !== undefined) user.education = toCleanString(education);

    if (skills !== undefined) {
      user.skills = Array.isArray(skills)
        ? skills.map((s) => String(s).trim()).filter(Boolean)
        : skills === null
          ? []
          : String(skills)
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);
    }

    await user.save();
    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user,
    });
  } catch (err) {
    next(err);
  }
};

// @desc Upload or replace profile avatar
// @route PUT /api/users/avatar
// @access Private
export const uploadAvatar = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError("Please upload an image file", 400);
    }
    const user = await User.findById(req.user?._id);
    if (!user) {
      throw new AppError("User not found", 404);
    }
    const result = await uploadToCloudinary({
      buffer: req.file.buffer,
      folder: "job-portal/avatars",
      resourceType: "image",
    });
    user.avatarUrl = result.secure_url;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Avatar uploaded successfully",
      avatarUrl: user.avatarUrl,
    });
  } catch (err) {
    next(err);
  }
};

// @desc Upload or replace seeker resume (PDF, DOC, DOCX)
// @route PUT /api/users/resume
// @access Private (seeker only)
export const uploadResume = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.file) {
      throw new AppError("Please upload a PDF, DOC, or DOCX resume", 400);
    }
    const user = await User.findById(req.user?._id).select("+resumePublicId");
    if (!user) {
      throw new AppError("User not found", 404);
    }

    const previousPublicId = user.resumePublicId;

    const result = await uploadToCloudinary({
      buffer: req.file.buffer,
      folder: "job-portal/resumes",
      resourceType: "auto",
      originalName: req.file.originalname,
    });

    user.resumeUrl = result.secure_url;
    user.resumePublicId = result.public_id;
    await user.save();

    if (previousPublicId && previousPublicId !== result.public_id) {
      try {
        await deleteFromCloudinary(previousPublicId);
      } catch (deleteErr) {
        console.error(
          "Failed to delete previous resume from Cloudinary:",
          deleteErr
        );
      }
    }

    res.status(200).json({
      success: true,
      message: "Resume uploaded successfully",
      resumeUrl: user.resumeUrl,
    });
  } catch (err) {
    next(err);
  }
};

// @desc Delete seeker resume
// @route DELETE /api/users/resume
// @access Private (seeker only)
export const deleteResume = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findById(req.user?._id).select("+resumePublicId");
    if (!user) {
      throw new AppError("User not found", 404);
    }

    if (!user.resumeUrl && !user.resumePublicId) {
      throw new AppError("No resume found to delete", 404);
    }

    if (user.resumePublicId) {
      try {
        await deleteFromCloudinary(user.resumePublicId);
      } catch (deleteErr) {
        console.error("Failed to delete resume from Cloudinary:", deleteErr);
      }
    }

    user.resumeUrl = undefined;
    user.resumePublicId = undefined;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Resume deleted successfully",
      resumeUrl: null,
    });
  } catch (err) {
    next(err);
  }
};

// @desc Get public profile of a user/candidate by ID
// @route GET /api/users/:id
// @access Public
export const getUserById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const userId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    const user = await User.findById(userId)
      .select("-email -phone -resumeUrl")
      .populate("company");

    if (!user) {
      throw new AppError("User not found", 404);
    }
    res.status(200).json({
      success: true,
      user,
    });
  } catch (err) {
    next(err);
  }
};