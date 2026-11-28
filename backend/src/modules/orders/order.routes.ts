import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { handleErrors } from "../../middleware/error.middleware.js";
import * as orders from "./order.controller.js";

const router = Router();
router.post("/place", authenticate, orders.place, handleErrors("Failed to place order"));
router.post("/verify", authenticate, orders.verify, handleErrors("Error in verifyOrder controller", 200));
router.post("/myorders", authenticate, orders.mine, handleErrors("An error occurred while trying to display orders"));
router.get("/list", orders.list, handleErrors("Error while fetching order list", 200));
router.post("/update-status", orders.updateStatus, handleErrors("Error in updating order status"));
export default router;
