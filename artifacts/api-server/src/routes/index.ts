import { Router, type IRouter } from "express";
import healthRouter from "./health";
import isdsRouter from "./isds";

const router: IRouter = Router();

router.use(healthRouter);
router.use(isdsRouter);

export default router;
