import { Request , Response , NextFunction } from "express";
import crypto from "crypto"
import User , {UserRole} from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import sendEmail from "../utils/sendEmail.js";
import { AppError } from "../middleware/errorMiddleware.js";

// @desc Register a new user (seeker or employer)
// @route POST /api/auth/register
// @access Public

export const register = async (
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const{name,email,password , role } = (req.body ?? {}) as{
            name ?: string;
            email ?: string;
            password ?: string;
            role ?: UserRole
        };
        const trimmedName = name?.trim()
        const normalizedEmail = email?.trim().toLowerCase()

        if(!trimmedName || !normalizedEmail || !password){
            throw new AppError('Name,email and password are required',400)
        }
        if(role && role !== "seeker" && role !=="employer"){
            throw new AppError("Role must be either 'seeker' or 'employer'",400)
        }
        if (password.length < 6) {
         throw new AppError("Password must be at least 6 characters", 400);
        }
        const existingUser = await User.findOne({email : normalizedEmail});
        if(existingUser){
            throw new AppError("An account with this email already exists",400)
        }
        const user = await User.create({
            name : trimmedName,
            email : normalizedEmail,
            password,
            role : role || "seeker"
        })

        const token = generateToken(user._id);

        res.status(201).json({
            success : true,
            token,
            user : {
                _id:user._id,
                name : user.name,
                email : user.email,
                role : user.role,
            },
        })

    }catch(err){
        next(err)
    }
}

// @desc Login user & return JWT
// @route POST /api/auth/login
// @access Public

export const login = async(
    req : Request,
    res : Response,
    next : NextFunction
): Promise<void> =>{
    try{
        const {email , password} =(req.body ?? {}) as{
            email ?: string;
            password ?: string
        };
        const normalizedEmail = email?.trim().toLowerCase();
        if(!normalizedEmail || !password){
            throw new AppError("Email and password are required",400);
        }
        const user = await User.findOne({email : normalizedEmail}).select("+password")

        if(!user || !(await user.comparePassword(password))){
            throw new AppError("Invalid email or password", 401);
        }
        const token = generateToken(user._id)

        res.status(200).json({
            success : true,
            token,
            user:{
                _id : user._id,
                name : user.name,
                email : user.email,
                role : user.role,
                company : user.company,
            },
        })

    }catch(err){
        next(err)
    }
}

// @desc Get current logged-in user
// @route GET /api/auth/me
// @access Private

export const getMe = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const user = await User.findById(req.user?._id).populate("company");
        if(!user){
            throw new AppError("User not found",404)
        }
        res.status(200).json({
            success : true,
            user,
        });
    }catch(err){
        next(err)
    }
}

// @desc Update password while logged in
// @route PUT /api/auth/update-password
// @access Private
export const updatePassword =async(
    req : Request,
    res : Response,
    next: NextFunction
):Promise<void> =>{
    try{
        const {currentPassword , newPassword} = (req.body ?? {}) as{
            currentPassword ?: string;
            newPassword ?: string
        };
        if(!currentPassword || !newPassword){
            throw new AppError("Current password and new password are required",400)
        }
        if (currentPassword === newPassword) {
            throw new AppError("New password must be different from current password", 400);
        }
        if(newPassword.length < 6){
            throw new AppError("New password must be at least 6 characters",400)
        }
        const user = await User.findById(req.user?._id).select("+password")
        if(!user){
            throw new AppError("User not found",404)
        }
        const isMatch = await user.comparePassword(currentPassword);
        if(!isMatch){
            throw new AppError("Current password is incorrect",401)
        }
        user.password = newPassword;
        await user.save()
        const token = generateToken(user._id);
        res.status(200).json({
            success : true,
            message : "Password updated successfully",
            token,
        })
    }catch(err){
        next(err)
    }
}

// @desc Send password reset link via Brevo
// @route POST /api/auth/forgot-password
// @access Public
export const forgotPassword = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void>=>{
    try{
        const {email} = (req.body ?? {}) as {email ?: string}
        const normalizedEmail = email?.trim().toLowerCase();
        if(!normalizedEmail){
            throw new AppError("Email is required",400)
        }
        const user =  await User.findOne({email:normalizedEmail});
        if(!user){
            throw new AppError("No user found with that email address",404)
        }
        const resetToken = user.getResetPasswordToken();
        await user.save({validateBeforeSave : false})
        const clientUrl = (
        process.env.CLIENT_URL || "http://localhost:5173"
            ).replace(/\/$/, "");
        const resetUrl = `${clientUrl}/reset-password/${resetToken}`;

        const html = `
      <div style="font-family: sans-serif; line-height: 1.5;">
        <h2>Password Reset Request</h2>
        <p>You requested a password reset for your Job Portal account.</p>
        <p>Click the link below to set a new password (valid for 15 minutes):</p>
        <a href="${resetUrl}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:6px;">
          Reset Password
        </a>
        <p style="margin-top:16px;color:#6b7280;font-size:13px;">
          If you did not request this, you can safely ignore this email.
        </p>
      </div>
    `;

        try{
            await sendEmail({
                to : user.email,
                subject : "Job Portal - Password Reset Link",
                html
            });
            res.status(200).json({
                success:true,
                message : "Password reset email sent",
            });
        }catch(emailErr){
            console.error("Failed to send password reset email : ", emailErr)
            user.resetPasswordToken = undefined;
            user.resetPasswordExpire = undefined;
            await user.save({validateBeforeSave : false})

            throw new AppError("Email could not be sent. Please try again later.",500);
        }
    }catch(err){
        next(err)
    }
}

// @desc Reset password using token from email
// @route PUT /api/auth/reset-password/:token
// @access Public
export const resetPassword = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const rawToken = (Array.isArray(req.params.token)
        ? req.params.token[0]
        : req.params.token) || ""

        if (!rawToken) {
        throw new AppError("Reset token is required", 400);
        }

        const {password} = (req.body ?? {}) as {password ?: string};
        if(!password || password.length < 6){
            throw new AppError("A new password of at least 6 characters is required",400);
        }
        const hashedToken = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");
        const user = await User.findOne({
            resetPasswordToken : hashedToken,
            resetPasswordExpire : {$gt : new Date()}
        })
        if(!user){
            throw new AppError("Invalid or expired reset token",400);
        }
        user.password = password;
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save()

        const token = generateToken(user._id)
        res.status(200).json({
            success : true,
            message : "Password reset successfully",
            token
        })
    }catch(err){
        next(err)
    }
}
