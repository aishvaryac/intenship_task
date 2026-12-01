import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { ROLES } from "./constants.js";

const { Schema } = mongoose;
const BCRYPT_COST = 12;

const userSchema = new Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, minlength: 2, maxlength: 40 },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"],
    },
    // Never selected or serialised by default. Use User.findOne(...).select("+passwordHash")
    // in the (future) login flow.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: { values: ROLES, message: "Invalid role" }, default: "member" },
    jobTitle: { type: String, trim: true, maxlength: 60, default: "" },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.passwordHash; // belt and braces: never leaks even if explicitly selected
        return ret;
      },
    },
  }
);

userSchema.statics.hashPassword = (plain) => bcrypt.hash(plain, BCRYPT_COST);
userSchema.methods.verifyPassword = function verifyPassword(plain) {
  return bcrypt.compare(plain, this.passwordHash); // requires select("+passwordHash")
};

export const User = mongoose.model("User", userSchema);
