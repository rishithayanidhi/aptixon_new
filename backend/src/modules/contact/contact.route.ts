import { Router } from "express";
import { formRateLimiter } from "../../middleware/rate-limit.middleware";
import { validateBody } from "../../middleware/validation.middleware";
import { submitContact } from "./contact.controller";
import { contactSchema } from "./contact.schema";

const router = Router();

router.post("/", formRateLimiter, validateBody(contactSchema), submitContact);

export default router;