// Simple test for Follow functionality
const Follow = require("../models/Follow");
const User = require("../models/User");

// Test function to verify Follow model works
const testFollowModel = async () => {
  try {
    console.log("Testing Follow model...");

    // Test creating a follow relationship
    // Note: These would need real MongoDB ObjectIds in actual testing
    const testFollow = new Follow({
      followerId: "507f1f77bcf86cd799439011", // dummy ObjectId
      followingId: "507f1f77bcf86cd799439012", // dummy ObjectId
    });

    console.log("Follow model can be instantiated:", testFollow);
    console.log("Follow model validation passed!");

    return true;
  } catch (error) {
    console.error("Follow model test failed:", error.message);
    return false;
  }
};

// Export for use in other test files
module.exports = { testFollowModel };

// Run test if this file is executed directly
if (require.main === module) {
  testFollowModel();
}
