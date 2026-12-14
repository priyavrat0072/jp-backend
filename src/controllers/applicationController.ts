import { Request,Response,NextFunction } from "express";
import Application , {ApplicationStatus} from "../models/Application.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import { AppError } from "../middleware/errorMiddleware.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import {sendEmail} from "../utils/sendEmail.js"
import { count } from "node:console";

const VALID_APPLICATION_STATUSES : ApplicationStatus[] =[
  "applied",
  "shortlisted",
  "interview",
  "rejected",
  "hired",
]

const getParams = (param : string | string[] | undefined ):string =>{
    if(Array.isArray(param)) return param[0] || ""
    return param || ""
}

//  @desc Apply to job (uses uploaded PDF or saved profile resume Url)
//  @route POST /api/application/:jobId
//  @access Private (Seeker Only)

export const applyToJob = async(
    req : Request,
    res : Response,
    next : NextFunction
) : Promise<void> =>{
    try {
        const jobId = getParams(req.params.jobId);
        const {coverNote} = req.body as {coverNote ?:string}
        const job = await Job.findById(jobId);
        if(!job){
            throw new AppError("Job not found",404)
        }
        if(job.status !== "open"){
            throw new AppError("This job is closed and no longer accepting applications", 400)
        }
        const existingApplication = await Application.findOne({
            job:job._id,
            applicant : req.user?._id
        })
        if(existingApplication){
            throw new AppError("You already applied for this job",400)
        }
        const seeker = await User.findById(req.user?._id)
        if(!seeker){
            throw new AppError("User not found",404)
        }
        let finalResumeUrl = seeker.resumeUrl || "";

        if(req.file){
            const uploaded =await uploadToCloudinary({
                buffer : req.file.buffer,
                folder : "job-portal/resumes",
                resourceType : "auto"
            })
            finalResumeUrl = uploaded.secure_url;
        }
        // Save as default profile resume if seeker didn't have one yet
        if(!seeker.resumeUrl){
            seeker.resumeUrl = finalResumeUrl;
            await seeker.save()
        }

        if(!finalResumeUrl){
            throw new AppError("Please upload a PDF resume or add one to your profile before applying",400)
        }

        const application = await Application.create({
            job : job._id,
            applicant : seeker._id,
            resumeUrl : finalResumeUrl,
            ...(coverNote?.trim() && { coverNote :  coverNote.trim() })
        })

        await application.populate({
            path : "job",
            select: "title location jobType experienceLevel status company",
            populate :{
                path:"company",
                select : "name logoUrl location"
            }
        })

        res.status(201).json({
            success : true,
            message : "Application submitted successfully",
            application
        })

    }catch(err){
        next(err)
    }
}

//  @desc Get al lapllications submitted by the logged-in seeker
//  @route GET /api/applications/me
//  @access Private (Seeker only)

export const getMyApplications = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const applications = await Application.find({applicant : req.user?._id})
        .populate({
            path : "job",
            select : "title location jobType experienceLevel salaryMin salaryMax status company",
            populate :{
                path : "company",
                select : "name logoUrl location industry"
            }
        })
        .sort({createdAt : -1});

        res.status(200).json({
            success : true,
            count : applications.length,
            applications,
        })

    }catch(err){
        next(err)
    }
}

//  @desc GET all application for a specific job (ATS view)
//  @route GET /api/applications/job/:jobId
//  @aceess Private (Employer owner only)

export const getJobApplications = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise <void> =>{
    try{
        const jobId = getParams(req.params.jobId);
        const statusFilter = typeof req.query.status === "string" ? req.query.status.trim() : "";
        const job = await Job.findById(jobId)
        if(!job){
            throw new AppError("Job not found",400)
        }
        if(job.employer.toString() !== req.user?._id.toString()){
            throw new AppError("Not authorized to view application for this job",403)
        }
        const filter : Record<string , unknown> = {job : job._id};
        if(statusFilter && VALID_APPLICATION_STATUSES.includes(statusFilter as ApplicationStatus)){
            filter.status = statusFilter
        }
        const application = await Application.find(filter)
        .populate(
            "applicant",
            "name email avatarUrl headline location skills experience education resumeUrl"
        )
        .sort({createdAt : -1})

        res.status(200).json({
            success : true,
            count : application.length,
            application
        })
    }catch(err){
        next(err)
    }
}

// @desc update an application's ATS status & email candidate via Brevo
// @route PUT /api/applications/:id/status
// @access Private (Employer owner only) 
export const updateApplication = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{

    }catch(err){
        next(err)
    }
}