import { Request, Response , NextFunction } from "express";
import jwt from "jsonwebtoken"
import User , {UserRole} from "../models/User.js";

interface JwtPayload {
    id: string;
}

export const protect = async(
    req : Request,
    res : Response,
    next : NextFunction
): Promise<void> =>{
    try{
        const authHeader = req.headers.authorization;
        if(!authHeader || !authHeader.startsWith("Bearer ")){
            res.status(401).json({
                success : false,
                message : "Not authorized , no token provided",
            });
            return;
        }
        const token = authHeader.split(" ")[1];
        const secret = process.env.JWT_SECRET;

        if(!secret){
            throw new Error("JWT secret is not defined")
        }

        const decoded = jwt.verify(token , secret)  as JwtPayload;
        const user = await User.findById(decoded.id)

        if(!user){
            res.status(401).json({
                success : false,
                message : "Not authorized, user no longer exists"
            });
            return
        }
        req.user = user;
        next();

    }catch{
        res.status(401).json({
            success : false,
            message : "Not authorized , invalid or expired token"
        });
    }
    
}
export const authorize = (...roles : UserRole[])=>{
    return (req : Request , res : Response, next:NextFunction):void=>{
        if(!req.user || !roles.includes(req.user.role)){
            res.status(403).json({
                success : false,
                message: `Role '${req.user?.role ?? "guest"}' is not authorized to access this route`,
            })
            return;
        }
        next();
    }
}
