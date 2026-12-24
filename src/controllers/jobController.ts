import { Request , Response , NextFunction } from "express";
import Job,{JobType , ExperienceLevel, JobStatus} from "../models/Job.js";
import Company from "../models/Company.js";
import { AppError } from "../middleware/errorMiddleware.js";
import User from "../models/User.js";
import Application from "../models/Application.js";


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

const  parseStringList = (value : string[] | string) : string[] =>{
    if(Array.isArray(value)){
        return value.map((item)=>String(item).trim()).filter(Boolean);
    }
    return String(value)
    .split(",")
    .map((item)=>item.trim())
    .filter(Boolean)
}

const dedupeSkills = (skills: string[]): string[] => {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const item of skills) {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      unique.push(trimmed);
    }
  }
  return unique;
};

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getTimestamp = (value: unknown): number =>
  value ? new Date(value as string | Date).getTime() : 0;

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
        } = (req.body ?? {}) as{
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
            requirements !== undefined ? parseStringList(requirements):[],
            skills : skills !== undefined ? parseStringList(skills):[],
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
        if (status !== "all") {
            filter.status = VALID_JOB_STATUSES.includes(status as JobStatus)
            ? status
            : "open";
        }

        if (search) {
        const safeSearch = escapeRegex(search);
        filter.$or = [
            { title: { $regex: safeSearch, $options: "i" } },
            { description: { $regex: safeSearch, $options: "i" } },
            { skills: { $regex: safeSearch, $options: "i" } },
        ];
        }

        if (location) {
        filter.location = { $regex: escapeRegex(location), $options: "i" };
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

// @desc Get skill-matched job recommendations for logged-in seeker
// @route GET /api/jobs/recommendations
// @access Private (Seeker only)
export const getRecommendedJobs = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const limit = Math.min(20, Math.max(1, Number(req.query.limit) || 6));

    const [seeker, appliedApplications] = await Promise.all([
      User.findById(req.user?._id).select("skills location"),
      Application.find({ applicant: req.user?._id }).select("job"),
    ]);

    if (!seeker) {
      throw new AppError("User not found", 404);
    }

    const seekerSkills = dedupeSkills(seeker.skills || []);
    if (seekerSkills.length === 0) {
      res.status(200).json({
        success: true,
        count: 0,
        hasSkills: false,
        message: "Add skills to your profile to see personalized job matches.",
        jobs: [],
      });
      return;
    }

    const seekerSkillSet = new Set(seekerSkills.map((s) => s.toLowerCase()));
    const seekerLocation = (seeker.location || "").trim().toLowerCase();
    const appliedJobIds = appliedApplications.map((app) => app.job);

    const openJobs = await Job.find({
      status: "open",
      ...(appliedJobIds.length > 0 && { _id: { $nin: appliedJobIds } }),
    })
      .populate("company", "name logoUrl location industry")
      .sort({ createdAt: -1 })
      .lean();

    const recommended = openJobs
      .map((job) => {
        const jobSkills = dedupeSkills(job.skills || []);
        const matchedSkills = jobSkills.filter((skill) =>
          seekerSkillSet.has(skill.toLowerCase())
        );

        const matchScore =
          jobSkills.length > 0
            ? Math.round((matchedSkills.length / jobSkills.length) * 100)
            : 0;

        const jobLocation = (job.location || "").trim().toLowerCase();
        const locationMatch = Boolean(
          seekerLocation &&
            jobLocation &&
            (jobLocation.includes(seekerLocation) ||
              seekerLocation.includes(jobLocation))
        );

        return {
          ...job,
          matchScore,
          matchedSkills,
          totalJobSkills: jobSkills.length,
          locationMatch,
        };
      })
      .filter((job) => job.matchedSkills.length > 0)
      .sort((a, b) => {
        if (b.matchScore !== a.matchScore) {
          return b.matchScore - a.matchScore;
        }
        if (b.matchedSkills.length !== a.matchedSkills.length) {
          return b.matchedSkills.length - a.matchedSkills.length;
        }
        if (a.locationMatch !== b.locationMatch) {
          return Number(b.locationMatch) - Number(a.locationMatch);
        }
        return (
          getTimestamp((b as { createdAt?: unknown }).createdAt) -
          getTimestamp((a as { createdAt?: unknown }).createdAt)
        );
      })
      .slice(0, limit);

    res.status(200).json({
      success: true,
      count: recommended.length,
      hasSkills: true,
      jobs: recommended,
    });
  } catch (err) {
    next(err);
  }
};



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
    } = (req.body ?? {}) as {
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
        job.requirements = parseStringList(requirements);
    }
    if(skills !== undefined){
        job.skills = parseStringList(skills)
    }

    if(salaryMin !== undefined) job.salaryMin = Number(salaryMin)
    if(salaryMax !== undefined) job.salaryMax = Number(salaryMax)

    if(job.salaryMin !== undefined &&
        job.salaryMax !== undefined &&
        job.salaryMin > job.salaryMax
    ) {
        throw new AppError("Minimum salary cannot exceed maximum salary", 400)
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
            throw new AppError("Status must be either 'open' or 'closed'", 400)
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
