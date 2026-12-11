import mongoose, {Document , Schema} from "mongoose";

export type JobType = "full-time" | "part-time" | "contract" | "internship" | "remote" ;
export type ExperienceLevel = "entry" | "mid" | "senior" | "lead"
export type JobStatus = "open" | "closed"

export interface IJob extends Document {
    company : mongoose.Types.ObjectId,
    employer : mongoose.Types.ObjectId,
    title : string,
    description : string,
    requirements : string[],
    skills : string[],
    salaryMin ?: number;
    salaryMax ?: number;
    location : string;
    jobType : JobType;
    experienceLevel : ExperienceLevel;
    status : JobStatus;
    createdAt : Date;
    updatedAt : Date
}

const jobSchema = new Schema<IJob>(
    {
        company :{
            type : Schema.Types.ObjectId,
            ref : "Company",
            required : true,
        },
        employer : {
            type : Schema.Types.ObjectId,
            ref : "User",
            required : true
        },
        title : {
            type : String,
            required : [true, "Job title is required"],
            trim : true
        },
        description:{
            type : String,
            required : [true , "Job description is required"]
        },
        requirements : {type:[String] , default : []},
        skills : {type : [String] , default : []},
        salaryMin : {type : Number},
        salaryMax : {type : Number},
        location : {
            type : String,
            required : [true , 'Job location is required'],
            trim : true,
        },
        jobType:{
            type : String,
            enum : ["full-time" , "part-time" , "contract" , "internship" , "remote" ],
            default : "full-time"
        },
        experienceLevel : {
            type : String,
            enum: ["entry" , "mid" , "senior" , "lead"],
            default : "entry"
        },
        status : {
            type : String,
            enum : ["open" ,"closed"],
            default : "open"
        }
    },{
        timestamps :true
    }
)

const Job = mongoose.model<IJob>("Job", jobSchema)
export default Job
