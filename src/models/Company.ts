import mongoose, {Document , Schema} from "mongoose";

export interface ICompany extends Document{
    owner : mongoose.Types.ObjectId,
    name : string,
    description ?: string,
    website ?: string,
    location ?: string,
    industry ?: string,
    logoUrl ?: string,
    createdAt : Date,
    updatedAt : Date
}

const companySchema = new Schema<ICompany>(
    {
        owner :{
            type : Schema.Types.ObjectId,
            ref : "User",
            required : true,
            unique : true,
        },
        name : {
        type : String,
        required : [true , "Company name is required"],
        trim : true
        },
        description : {type : String , trim : true},
        website : {type : String , trim : true},
        location : {type : String , trim : true},
        industry : {type : String , trim : true },
        logoUrl : {type :  String}
    },{
        timestamps : true
    }
)
const Company = mongoose.model<ICompany>("Company", companySchema)
export default Company