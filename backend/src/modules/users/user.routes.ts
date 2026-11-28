import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { handleErrors } from "../../middleware/error.middleware.js";
import * as users from "./user.controller.js";

const router = Router();
router.post("/signup", users.signUp);
router.post("/signin", users.signIn);
router.post("/signout", users.signOut);
router.get("/auth/status", authenticate, users.authStatus);
router.use(handleErrors("Internal server error. Please try again later."));
export default router;
