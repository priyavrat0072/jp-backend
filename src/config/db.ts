// Mongo DB connection

import mongoose from "mongoose";

const connectDB = async(): Promise<void> =>{
    try{
        const mongoUri = process.env.MONGO_URI
        if(!mongoUri){
            throw new Error('Mongo Uri is not defined in .env file')
        }
        const conn = await mongoose.connect(mongoUri)
        console.log(`MongoDB connected sucessfully in ts mode`)
    }catch(error){
        console.error(error)
        process.exit(1)
    }
}
export default connectDB