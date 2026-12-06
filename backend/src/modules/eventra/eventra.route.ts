import { Router } from "express";
import { getPublicEventraEventsController } from "./eventra.controller";

const router = Router();

router.get("/", getPublicEventraEventsController);

export default router;
