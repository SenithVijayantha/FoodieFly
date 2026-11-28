import { Router } from "express";
import { handleErrors } from "../../middleware/error.middleware.js";
import * as food from "./food.controller.js";
import { upload } from "./food.upload.js";

const router = Router();
router.post("/add", upload.single("image"), food.add, handleErrors("Internal server error"));
router.get("/list", food.list);
router.delete("/remove", upload.none(), food.remove);
export default router;
