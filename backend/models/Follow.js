const mongoose = require("mongoose");

const followSchema = new mongoose.Schema(
  {
    followerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    followingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure a user can't follow the same person twice
followSchema.index({ followerId: 1, followingId: 1 }, { unique: true });

// Prevent users from following themselves
followSchema.pre("save", function (next) {
  if (this.followerId.equals(this.followingId)) {
    next(new Error("Users cannot follow themselves"));
  } else {
    next();
  }
});

module.exports = mongoose.model("Follow", followSchema);
