import express from "express";
import dotenv from "dotenv";
import connectDb from "./config/db.js";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes.js";
import cors from "cors";
import userRouter from "./routes/user.routes.js";
import shopRouter from "./routes/shop.routes.js";
import itemRouter from "./routes/items.routes.js";
import orderRouter from "./routes/order.routes.js";
import { Server } from "socket.io";
import http from "http";

dotenv.config();

const app = express();
const server=http.createServer(app)

const io=new Server(server,{
  cors:{
    origin:"http://localhost:5173",
    credentials:true,
    methods:['POST','GET']
  }
})





app.use(express.json());
app.use(cookieParser());
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  }),
);

app.get("/", (req, res) => {
  res.send("hello world");
  console.log("hello world");
});

app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/shop", shopRouter);
app.use("/api/item", itemRouter);
app.use("/api/order", orderRouter);
connectDb().then(() => {
  server.listen(3000, () => {
    console.log(`Server is running on port 3000`);
  });
});
