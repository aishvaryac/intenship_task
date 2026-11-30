import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { idParams } from "../validators/common.js";
import { createTaskSchema, updateTaskSchema, listTasksQuery } from "../validators/task.validators.js";
import * as c from "../controllers/task.controller.js";

const router = Router();

router.route("/").get(validate({ query: listTasksQuery }), c.listTasks).post(validate({ body: createTaskSchema }), c.createTask);

router
  .route("/:id")
  .get(validate({ params: idParams }), c.getTask)
  .patch(validate({ params: idParams, body: updateTaskSchema }), c.updateTask)
  .delete(validate({ params: idParams }), c.deleteTask);

export default router;
