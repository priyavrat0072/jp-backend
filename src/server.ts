import express, { Request, Response } from "express";
import dotenv from "dotenv";
import cors from "cors";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js"
import userRoute from "./routes/userRoute.js"
import companyRoutes from "./routes/companyRoutes.js"
import jobRoutes from "./routes/jobRoutes.js"
import applicationRoutes from "./routes/applicationRoutes.js"
import { notFound,errorHandler } from "./middleware/errorMiddleware.js";


dotenv.config();
connectDB();

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get("/api/health", (_req: Request, res: Response) => {
  res.status(200).json({ success: true, message: "Job Portal API is running" });
});

app.use("/api/auth",authRoutes)
app.use("/api/users", userRoute)
app.use("/api/companies",companyRoutes)
app.use("/api/jobs",jobRoutes)
app.use("/api/applications",applicationRoutes)

app.use(notFound)
app.use(errorHandler)

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));