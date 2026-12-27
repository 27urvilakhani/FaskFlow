import mongoose from "mongoose";

const categorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 30,
    },
    icon: {
      type: String,
      default: "📁",
      trim: true,
    },
    color: {
      type: String,
      default: "#6366f1",
      trim: true,
    },
  },
  { timestamps: true }
);

// Prevent duplicate category names for the same user
categorySchema.index({ user: 1, name: 1 }, { unique: true });

export default mongoose.model("Category", categorySchema);