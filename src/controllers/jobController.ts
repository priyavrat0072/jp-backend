import { Request , Response , NextFunction } from "express";
import Job,{JobType , ExperienceLevel, JobStatus} from "../models/Job.js";
import Company from "../models/Company.js";
import { AppError } from "../middleware/errorMiddleware.js";


const VALID_JOB_TYPES : JobType[] = [
  "full-time",
  "part-time",
  "contract",
  "internship",
  "remote",
]

const VALID_EXPERIENCE_LEVELS :ExperienceLevel[] = [
  "entry",
  "mid",
  "senior",
  "lead",
]

const VALID_JOB_STATUSES : JobStatus[] = ["open","closed"]
const  parseSrtingList = (value : string[] | string) : string[] =>{
    if(Array.isArray(value)){
        return value.map((item)=>String(item).trim()).filter(Boolean);
    }
    return String(value)
    .split(",")
    .map((item)=>item.trim())
    .filter(Boolean)
}

// @desc Create a new job postig
// @route POST /api/jobs
// @access Private(Employer only)

export const createJob = async(
    req:Request,
    res:Response,
    next:NextFunction
):Promise<void>=>{
    try{
        const {
            title,
            description,
            requirements,
            skills,
            salaryMin,
            salaryMax,
            location,
            jobType,
            experienceLevel
        } = req.body as{
            title ?: string,
            description ?: string,
            requirements ?: string[] | string,
            skills ?: string[] | string,
            salaryMin ?: number,
            salaryMax ?: number,
            location ?: string,
            jobType ?: JobType,
            experienceLevel ?: ExperienceLevel
        }
        const company = await Company.findOne({owner : req.user?._id});
        if(!company){
            throw new AppError(
                "Create a company profile before posting a job",
                400
            )
        }
        if(!title?.trim() || !description?.trim() || !location?.trim()){
            throw new AppError(
                "Job title,description, and location are required",
                400
            )
        }
        if(jobType && !VALID_JOB_TYPES.includes(jobType)){
            throw new AppError(`Invalid jobType. Must be one of: ${VALID_JOB_TYPES.join(", ")}`,400)
        }
        if(experienceLevel && !VALID_EXPERIENCE_LEVELS.includes(experienceLevel)){
            throw new AppError(`Invalid experienceLevel. Must be one of: ${VALID_EXPERIENCE_LEVELS.join(", ")}`,400)
        }
        if(salaryMin !== undefined &&
            salaryMax !== undefined &&
            Number(salaryMin) > Number(salaryMax)
        ){
            throw new AppError("Minimum salary cannot exceed maximum salary",400)
        }
        const job = await Job.create({
            company : company._id,
            employer : req.user?._id,
            title : title.trim(),
            description : description.trim(),
            requirements:
            requirements !== undefined ? parseSrtingList(requirements):[],
            skills : skills !== undefined ? parseSrtingList(skills):[],
            ...(salaryMin !== undefined && {salaryMin :Number(salaryMin)}),
            ...(salaryMax !== undefined && {salaryMax : Number(salaryMax)}),
            location : location.trim(),
            jobType:jobType || "full-time",
            experienceLevel:experienceLevel || "entry"
        })
        await job.populate("company","name logoUrl location industry");
        res.status(201).json({
            success : true,
            message : "Job posted successfully",
            job,
        })
    }catch(err){
        next(err)
    }
}

// @desc get all jobs with search, filter and pagination
// @route GET /api/jobs
// access Public
export const getAllJobs = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
        const location = typeof req.query.location === "string" ? req.query.location.trim() : ""
        const jobType = typeof req.query.jobType === "string" ? req.query.jobType.trim() : ""
        const experienceLevel = typeof req.query.experienceLevel === "string" ? req.query.experienceLevel.trim():""
        const company = typeof req.query.company === "string" ? req.query.company.trim() : ""
        const minSalary = typeof req.query.minSalary === "string" ? Number(req.query.minSalary) : NaN
        const status = typeof req.query.status === "string" ? req.query.status.trim() : "open"

        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1,Number(req.query.limit)||10))
        const skip = (page-1) * limit

        const filter:Record<string , unknown> = {}
        if(status && status !== "all"){
            filter.status = status
        }

        if (search) {
            filter.$or = [
                { title: { $regex: search, $options: "i" } },
                { description: { $regex: search, $options: "i" } },
                { skills: { $regex: search, $options: "i" } },
            ];
        }

        if(location){
            filter.location = {$regex : location , $options : "i"}
        }

        if(jobType && VALID_JOB_TYPES.includes(jobType as JobType)){
            filter.jobType = jobType
        }

        if(experienceLevel && VALID_EXPERIENCE_LEVELS.includes(experienceLevel as ExperienceLevel)){
            filter.experienceLevel = experienceLevel
        }
        if(company){
            filter.company = company
        }
        if(!Number.isNaN(minSalary) && minSalary>0){
            filter.salaryMax = {$gte : minSalary}
        }

        const [jobs , total] = await Promise.all([
            Job.find(filter)
            .populate("company","name logoUrl location industry")
            .sort({createdAt: -1})
            .skip(skip)
            .limit(limit),
            Job.countDocuments(filter)
        ])
        res.status(200).json({
            success : true,
            count : jobs.length,
            total,
            page,
            pages : Math.ceil(total/limit),
            jobs,
        })

    }catch(err){
        next(err)
    }
}

// @desc Get all jobs posted by logged-in employer
// @route GET /api/jobs/me
// @access Private(Employer only)

export const getMyJobs = async(
    req:Request,
    res:Response,
    next:NextFunction
):Promise<void> =>{
    try{
        const jobs = await Job.find({employer : req.user?._id})
        .populate("company","name logoUrl location")
        .sort({createdAt : -1})

        res.status(200).json({
            success : true,
            count : jobs.length,
            jobs
        })
    }catch(err){
        next(err)
    }
}

//  @desc GET single job by Id
//  @route GET /api/jobs/:id
//  @access Public

export const getJobById = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const jobId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
        const job = await Job.findById(jobId)
        .populate("company" , "name description website location industry logoUrl")
        if(!job){
            throw new AppError("Job not found",404)
        }
        res.status(200).json({
            success:true,
            job
        });
    }catch(err){
        next(err)
    }
}

// @desc Update a job posting (or close/reopen it)
// @route PUT /api/jobs/:id
// @access Private (Employer owner only)

export const updateJob = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const jobId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id

        const job = await Job.findById(jobId);
        if(!job){
            throw new AppError("Job not found",404)
        }
        if(job.employer.toString() !== req.user?._id.toString()){
            throw new AppError("not authorized to update this job",403)
        }

        const {
      title,
      description,
      requirements,
      skills,
      salaryMin,
      salaryMax,
      location,
      jobType,
      experienceLevel,
      status,
    } = req.body as {
      title?: string;
      description?: string;
      requirements?: string[] | string;
      skills?: string[] | string;
      salaryMin?: number;
      salaryMax?: number;
      location?: string;
      jobType?: JobType;
      experienceLevel?: ExperienceLevel;
      status?: JobStatus;
    };

    if(title !== undefined){
        if(!title.trim()) throw new AppError("Job title cannot be empty",400)
            job.title = title.trim()
    }

    if(description !== undefined){
        if(!description.trim()){
            throw new AppError("Job description cannot be empty",400)
        }
        job.description = description.trim()
    }

    if(location !== undefined){
        if(!location.trim()){
            throw new AppError("Job location cannot be empty",400)
        }
        job.location = location.trim()
    }
    if(requirements !== undefined){
        job.requirements = parseSrtingList(requirements);
    }
    if(skills !== undefined){
        job.skills = parseSrtingList(skills)
    }

    if(salaryMin !== undefined) job.salaryMin = Number(salaryMin)
    if(salaryMax !== undefined) job.salaryMax = Number(salaryMax)

    if(job.salaryMin !== undefined &&
        job.salaryMax !== undefined &&
        job.salaryMin > job.salaryMax
    ) {
        throw new AppError("Minimun salary cannot exceed max salary",400)
    }

    if(jobType !== undefined){
        if(!VALID_JOB_TYPES.includes(jobType)){
            throw new AppError(
                `Invalid jobType. Must be one of: ${VALID_JOB_TYPES.join(", ")}`,400
            )
        }
        job.jobType = jobType
    }

    if(experienceLevel !== undefined){
        if(!VALID_EXPERIENCE_LEVELS.includes(experienceLevel)){
            throw new AppError(
             `Invalid experienceLevel. Must be one of: ${VALID_EXPERIENCE_LEVELS.join(", ")}`,400
            )
        }
        job.experienceLevel = experienceLevel
    }

    if(status !== undefined){
        if(!VALID_JOB_STATUSES.includes(status)){
            throw new AppError("Status must be either 'open' or 'closed",400)
        }
        job.status = status
    }
    await job.save()
    await job.populate("company","name logoUrl location industry")

    res.status(200).json({
        success : true,
        message : "Job updated successfully",
        job
    })
    }catch(err){
        next(err)
    }
}

//  @desc Delete a job posting
//  @route DELETE /api/jobs/:id
//  @access Private (Employer owner only)

export const deleteJob = async(
    req : Request,
    res : Response,
    next : NextFunction
) : Promise<void>=>{
    try{
        const jobId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

        const job = await Job.findById(jobId);
        if(!job){
            throw new AppError("Job not found", 404)
        }
        if(job.employer.toString() !== req.user?._id.toString()){
            throw new AppError("Not authorized to delete this job",403)
        }
        await job.deleteOne()

        res.status(200).json({
            success : true,
            message : "Job deleted successfully"
        })
    }catch(err){
        next(err)
    }
}
