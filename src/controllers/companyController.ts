import { Request, Response , NextFunction } from "express";
import Company from "../models/Company.js";
import User from "../models/User.js";
import { AppError } from "../middleware/errorMiddleware.js";
import { uploadToCloudinary } from "../config/cloudinary.js";

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");


//  @desc Create a company profile (one per employer)
//  @route POST /api/companies
//  @access Private (Employer Only)

export const createCompany = async(
    req:Request,
    res:Response,
    next :NextFunction
): Promise<void> =>{
    try{
        const {name , description ,website, location ,industry} = (req.body ?? {}) as {
            name ?: string,
            description ?: string,
            website ?: string,
            location ?: string,
            industry ?: string
        }
        if(!name || !name.trim()){
            throw new AppError("Company name is required",400)
        }
        const existingCompany = await Company.findOne({owner : req.user?._id});
        if(existingCompany){
            throw new AppError("You have already created a company profile",400)
        }
        const company = await Company.create({
            owner : req.user?._id,
            name : name.trim(),
            description : description?.trim(),
            website : website?.trim(),
            location : location?.trim(),
            industry : industry?.trim()
        })
        await User.findByIdAndUpdate(req.user?._id,{company : company._id})
        res.status(201).json({
            success : true,
            message:"Company created successfully",
            company
        })
    }catch(err){
        next(err)
    }
}

//  @desc Get logged-in employer's company profile
//  @route GET /api/companies/me
//  @access Private (Employer only)
export const getMyCompany = async(
    req :Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const company = await Company.findOne({owner : req.user?._id})
        if(!company){
            throw new AppError("Company profile not found",404)
        }
        res.status(200).json({
            success : true,
            company,
        })
    }catch(err){
        next(err)
    }
}

//  @desc Update logged-in employer's company profile
//  @route PUT /api/companies/me
//  @access Private (Employer only)
export const updateCompany = async(
    req : Request,
    res : Response,
    next : NextFunction
): Promise<void> =>{
    try{
        const {name , description , website , location , industry} = (req.body ?? {}) as{
            name ?: string,
            description ?: string,
            website ?: string;
            location ?: string,
            industry ?: string
        };
        const company = await Company.findOne({owner : req.user?._id});
        if(!company){
            throw new AppError("Company profile not found",404)
        }
        if(name !== undefined){
            if(!name.trim()){
                throw new AppError("Company name cannot be empty",400)
            }
            company.name = name.trim()
        }
        if(description !== undefined) company.description = description.trim()
        if(website !== undefined) company.website = website.trim();
        if(location !== undefined) company.location = location.trim();
        if(industry !== undefined) company.industry = industry.trim()
            await company.save();
            res.status(200).json({
                success : true,
                message : "Company Updated successfully",
                company
            })
    }catch(err){
        next(err)
    }
}

// @desc Upload or replace company logo
// @route PUT /api/companies/logo
// @access Private(Employer only)
export const uploadCompanyLogo = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        if(!req.file){
            throw new AppError("Please upload logo image",400)
        }
        const company = await Company.findOne({owner : req.user?._id});
        if(!company){
            throw new AppError("Create a company profile before uploading a logo",404)
        }
        const result = await uploadToCloudinary({
            buffer : req.file.buffer,
            folder : "job-portal/logos",
            resourceType:"image"
        });
        company.logoUrl = result.secure_url;
        await company.save()
        res.status(200).json({
            success : true,
            message : "Company logo uploaded successfully",
            logoUrl : company.logoUrl
        })
    }catch(err){
        next(err)
    }
}

// @desc Get all compnies(with optional search/indiustry filter)
// @route GET /api/companies
// @access Public

export const getAllCompanies = async(
    req : Request,
    res : Response,
    next :NextFunction
):Promise<void> =>{
    try{
        const search = typeof req.query.search === "string" ? req.query.search.trim() : ""
        const industry = typeof req.query.industry === "string" ? req.query.industry.trim() : ""
        const filter : Record<string , unknown> ={}
        if (search) {
            filter.name = { $regex: escapeRegex(search), $options: "i" };
            }
        if (industry) {
            filter.industry = { $regex: escapeRegex(industry), $options: "i" };
            }
        const companies = await Company.find(filter).sort({createdAt : -1})
        res.status(200).json({
            success : true,
            count : companies.length,
            companies
        })
    }catch(err){
        next(err)
    }
}

// @desc Get single company byy Id
// @route GET /api/companies/:id
// @access Public
export const getCompanyById = async(
    req : Request,
    res : Response,
    next : NextFunction
):Promise<void> =>{
    try{
        const companyId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id
        const company = await Company.findById(companyId).populate(
            "owner",
            "name email avatarUrl"
        )
        if(!company){
            throw new AppError("Company not found",404);
        }
        res.status(200).json({
            success : true,
            company
        })
    }catch(err){
        next(err)
    }
}