import mongoose, {Document , Schema} from "mongoose";
import bcrypt from "bcryptjs";
import crypto from 'crypto'

export type UserRole = "seeker" | "employer"

export interface IUser extends Document{
    name : string;
    email : string;
    password : string;
    phone ?: string;
    role : UserRole;
    headline? : string;
    bio? : string;
    location? : string;
    skills : string[];
    experience? : string;
    education? : string;
    avatarUrl? : string;
    resumeUrl? : string;
    resumePublicId ?: string;
    company? : mongoose.Types.ObjectId;
    resetPasswordToken?: string;
    resetPasswordExpire?: Date;
    createdAt : Date;
    updatedAt : Date;
    comparePassword(cnadidatePassword : string) : Promise<boolean>;
    getResetPasswordToken() : string;
}

const userSchema = new Schema<IUser>(
    {
    name : {
        type : String,
        required : true,
        trim : true
        },
    email:{
        type : String,
        required : true,
        unique : true,
        lowercase : true,
        trim : true
    },
    password : {
        type : String,
        required : true,
        minLength : 6,
        select : false
    },
    role : {
        type :String,
        enum : ["seeker","employer"],
        default : "seeker"
    },
    phone:{
        type:String,
        trim : true
    },
    headline : {type : String , trim : true },
    bio : {type:String , trim : true},
    location : {type :String , trim : true},
    skills : {type : [String] , default : []},
    experience : {type : String , trim : true},
    education: { type: String, trim: true },
    avatarUrl : {type : String},
    resumeUrl : {type : String},
    resumePublicId:{type:String ,select:false, trim:true},
    company : {
        type : Schema.Types.ObjectId,
        ref : "Company"  
    },
    resetPasswordToken : {type :String , select:false},
    resetPasswordExpire : {type : Date , select:false}
},{
    timestamps : true
}
);

userSchema.pre("save" , async function (){
    if(!this.isModified("password")) return;
    const salt = await bcrypt.genSalt(10)
    this.password = await bcrypt.hash(this.password , salt)
})

userSchema.methods.comparePassword = async function(
    cnadidatePassword : string 
): Promise<boolean>{
    return bcrypt.compare(cnadidatePassword , this.password)
}

userSchema.methods.getResetPasswordToken = function (): string {
    const resetToken = crypto.randomBytes(20).toString("hex")

    this.resetPasswordToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex")

    this.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);

    return resetToken;
}

const User = mongoose.model<IUser>("User",userSchema)
export default User