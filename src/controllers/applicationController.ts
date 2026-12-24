import { Request,Response,NextFunction } from "express";
import Application , {ApplicationStatus} from "../models/Application.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import { AppError } from "../middleware/errorMiddleware.js";
import { uploadToCloudinary } from "../config/cloudinary.js";
import sendEmail from "../utils/sendEmail.js"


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
        const {coverNote} = (req.body ?? {}) as {coverNote ?:string}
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
                resourceType : "auto",
                originalName: req.file.originalname,
            })
            finalResumeUrl = uploaded.secure_url;
        // Save as default profile resume if seeker didn't have one yet
        if(!seeker.resumeUrl){
            seeker.resumeUrl = finalResumeUrl;
            seeker.resumePublicId = uploaded.public_id;
            await seeker.save()
        }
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
            throw new AppError("Job not found",404)
        }
        if(job.employer.toString() !== req.user?._id.toString()){
            throw new AppError("Not authorized to view application for this job",403)
        }
        const filter : Record<string , unknown> = {job : job._id};
        if(statusFilter && VALID_APPLICATION_STATUSES.includes(statusFilter as ApplicationStatus)){
            filter.status = statusFilter
        }
        const applications = await Application.find(filter)
        .populate(
            "applicant",
            "name email phone avatarUrl headline location skills experience education resumeUrl"
        )
        .sort({createdAt : -1})

        res.status(200).json({
            success : true,
            count : applications.length,
            applications
        })
    }catch(err){
        next(err)
    }
}

// @desc update an application's ATS status & email candidate via Brevo
// @route PUT /api/applications/:id/status
// @access Private (Employer owner only) 
export const updateApplicationStatus = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const applicationId = getParams(req.params.id)
        const {status} = (req.body ?? {}) as {status ?: ApplicationStatus}

        if(!status || !VALID_APPLICATION_STATUSES.includes(status)){
            throw new AppError(`Invalid status. Must be one of: ${VALID_APPLICATION_STATUSES.join(", ")}`,
        400)
        }

        const application = await Application.findById(applicationId)
        .populate({
            path:"job",
            select : "title employer company",
            populate:{
                path : "company",
                select : "name"
            }
        })
        .populate("applicant","name email");
        if(!application){
            throw new AppError("Application not found",404)
        }

        const populatedJob = application.job as unknown as{
            _id : string,
            title : string,
            employer : {toString() : string};
            company :{name ?: string};
        };

        const populatedApplicant = application.applicant as unknown as{
            _id : string,
            name : string,
            email : string
        }

        if(populatedJob.employer.toString() !== req.user?._id.toString()){
            throw new AppError("Not Authorized to update this application status",403)
        }
        application.status = status;
        await application.save()

 // Send non-blocking Brevo status update email when moving past "applied"
    if (status !== "applied" && populatedApplicant?.email) {
      const companyName = populatedJob.company?.name || "the hiring team";
      const statusLabels: Record<Exclude<ApplicationStatus, "applied">, string> =
        {
          shortlisted: "Shortlisted",
          interview: "Moved to Interview Stage",
          rejected: "Not Selected",
          hired: "Hired / Offer Extended",
        };

      try {
        await sendEmail({
          to: populatedApplicant.email,
          subject: `Application Update: ${populatedJob.title} at ${companyName}`,
          html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1f2937;">
              <h2>Application Status Update</h2>
              <p>Hi ${populatedApplicant.name},</p>
              <p>Your application for <strong>${populatedJob.title}</strong> at <strong>${companyName}</strong> has been updated to:</p>
              <p style="display: inline-block; padding: 6px 12px; background: #f3f4f6; border-radius: 6px; font-weight: bold;">
                ${statusLabels[status]}
              </p>
              <p>Log in to your Job Portal dashboard to view full details.</p>
            </div>
          `,
        });
      } catch (emailErr) {
        console.error("Failed to send ATS status email via Brevo:", emailErr);
      }
    }
        
        res.status(200).json({
            success : true,
            message : `Application marked as ${status}`
        })

    }catch(err){
        next(err)
    }
}

//  @desc Withdraw an application (Seeker only)
//  @route DELETE /api/applications/:id
//  @access Private (Seeker owner only)

export const WithdrawApplication = async(
    req: Request,
    res : Response,
    next : NextFunction
) : Promise<void> =>{
    try {
        const applicationId = getParams(req.params.id);
        const application = await Application.findById(applicationId);
        if(!application){
            throw new AppError("Application not found",404)
        }
        if(application.applicant.toString() !== req.user?._id.toString()){
            throw new AppError("Not authorized to withdraw this application", 403)
        }
        if(application.status === "hired"){
            throw new AppError("Cannot withdraw an application after being hired", 400)
        }
        await application.deleteOne();
        res.status(200).json({
            success : true,
            message : "Application withdraw successfully"
        })
    } catch (err) {
        next(err)
    }
}