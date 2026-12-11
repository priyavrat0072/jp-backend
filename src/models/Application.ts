import mongoose, {Document, Schema} from "mongoose";

export type ApplicationStatus = | "applied"
  | "shortlisted"
  | "interview"
  | "rejected"
  | "hired";

export interface IApplication extends Document{
    job : mongoose.Types.ObjectId;
    applicant : mongoose.Types.ObjectId;
    resumeUrl : string;
    coverNote ?: string;
    status : ApplicationStatus;
    createdAt : Date;
    updatedAt : Date
}

const applicationSchema = new Schema<IApplication>(
    {
        job:{
            type : Schema.Types.ObjectId,
            ref:"Job",
            required : true,
        },
        applicant :{
            type : Schema.Types.ObjectId,
            ref:"User",
            required : true
        },
        resumeUrl :{
            type : String,
            required :[true , "Resume URL is required"]
        },
        coverNote : {type : String , trim : true},
        status :{
            type : String,
            enum: ["applied", "shortlisted", "interview", "rejected", "hired"],
            default:"applied"
        }
    },{
        timestamps : true
    }
)

applicationSchema.index({job : 1 , applicant : 1},{unique : true});
const Application = mongoose.model<IApplication>("Application",applicationSchema);
export default Application