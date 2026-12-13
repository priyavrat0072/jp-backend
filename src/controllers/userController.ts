import { Request , Response , NextFunction } from "express";
import User from "../models/User.js";
import { AppError } from "../middleware/errorMiddleware.js";
import { uploadToCloudinary } from "../config/cloudinary.js";

// @desc Get current loggeg-in usrer's full profile
// @route GET /api/users/profile
// @access Private

export const getMyProfile = async(
    req : Request,
    res : Response,
    next : NextFunction
): Promise<void> =>{
    try {
        const user = await User.findById(req.user?._id).populate("company")
        if(!user){
            throw new AppError("User not found",404);
        }
        res.status(200).json({
            success : true,
            user,
        })
    } catch (err) {
        next(err)
    }
}

// @desc Update user profile details
// @route PUT /api/users/profile
// @access Private
export const updateProfile = async(
    req : Request,
    res : Response,
    next : NextFunction
): Promise<void> =>{
    try{
        const {
            name,
            headline,
            bio,
            location,
            skills,
            experience,
            education
        } = req.body as{
            name ?: string,
            headline ?: string,
            bio ?: string;
            location ?: string;
            skills ?: string[] | string,
            experience ?: string;
            education ?: string
        }
        const user = await User.findById(req.user?._id);
        if(!user){
            throw new AppError("User not found",404)
        }
        if(name !== undefined) user.name = name.trim()
        if(headline !== undefined) user.headline = headline.trim()
        if(bio !== undefined) user.bio = bio.trim()
        if(location !== undefined) user.location = location.trim()
        if(experience !== undefined) user.experience = experience.trim()
        if(education !== undefined) user.education = education.trim()   

        if(skills !== undefined){
            user.skills = Array.isArray(skills)
            ? skills.map((s)=> String(s).trim()).filter(Boolean)
            : String(skills)
            .split(",")
            .map((s)=>s.trim())
            .filter(Boolean)
        }
        await user.save();
        res.status(200).json({
            success : true,
            message : "Profile update successfully",
            user,
        })
    }catch(err){
        next(err)
    }
}

//@desc Upload or replace profile avatar
// @route PUT /api/users/avatar
// @access Private
export const uploadAvatar = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try {
        if(!req.file){
            throw new AppError("Please upload an image file",400)
        }
        const user = await User.findById(req.user?._id);
        if(!user){
            throw new AppError("User Not found",404);
        }
        const result = await uploadToCloudinary({
            buffer : req.file.buffer,
            folder : "job-portal/avatars",
            resourceType : "image"
        })
        user.avatarUrl = result.secure_url;
        await user.save()

        res.status(200).json({
            success : true,
            message : "Avatar uploaded successfully",
            avatarUrl : user.avatarUrl, 
        })
    } catch (err) {
        next(err)
    }
}

// @desc Upload or replace seeker resume (PDF)
// @route PUT api/users/resume
// @access Private (seeker only)

export const uploadResume = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        if(!req.file){
            throw new AppError("Please upload a PDF resume",400)
        }
        const user = await User.findById(req.user?._id);
        if(!user){
            throw new AppError("User not found",404)
        }
        const result = await uploadToCloudinary({
            buffer : req.file.buffer,
            folder : "job-portal/resumes",
            resourceType : "auto"
        })
        user.resumeUrl = result.secure_url;
        await user.save();
        res.status(200).json({
            success : true,
            message : "Resume uploaded successfully",
            resumeUrl : user.resumeUrl
        })
    }catch(err){
        next(err)
    }
}

// @desc Get public profile of a user/ candidate by ID
// @route GET /api/users/:id
// @access Public
export const getUserById = async(
    req : Request,
    res : Response,
    next : NextFunction
) : Promise<void> =>{
    try {
        const userId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id
        const user = await User.findById(userId)
        .select("-resetPasswordToken -resetPasswordExpire")
        .populate("company")

        if(!user){
            throw new AppError("User not found",404);
        }
        res.status(200).json({
            success : true,
            user,
        })
    } catch (err) {
        next(err)
    }
}
