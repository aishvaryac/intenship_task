import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { idParams } from "../validators/common.js";
import { createUserSchema, updateUserSchema, listUsersQuery } from "../validators/user.validators.js";
import * as c from "../controllers/user.controller.js";

const router = Router();

router.route("/").get(validate({ query: listUsersQuery }), c.listUsers).post(validate({ body: createUserSchema }), c.createUser);

router
  .route("/:id")
  .get(validate({ params: idParams }), c.getUser)
  .patch(validate({ params: idParams, body: updateUserSchema }), c.updateUser)
  .delete(validate({ params: idParams }), c.deleteUser);

export default router;
