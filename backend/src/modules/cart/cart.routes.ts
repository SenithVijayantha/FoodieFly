import { Router } from "express";
import { authenticate } from "../../middleware/auth.middleware.js";
import { handleErrors } from "../../middleware/error.middleware.js";
import * as cart from "./cart.controller.js";

const router = Router();
const readOrRemoveError = handleErrors("An error occurred while trying to remove form the cart");
router.post("/add", authenticate, cart.add, handleErrors("An error occurred while trying to add to the cart"));
router.post("/remove", authenticate, cart.remove, readOrRemoveError);
router.get("/get", authenticate, cart.get, readOrRemoveError);
export default router;
