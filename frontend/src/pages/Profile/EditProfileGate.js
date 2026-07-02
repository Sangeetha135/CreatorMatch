import React from "react";
import { useSelector } from "react-redux";
import { Navigate } from "react-router-dom";
import EditBrandProfile from "./EditBrandProfile";
import EditInfluencerProfile from "./EditInfluencerProfile";

/**
 * Routes /profile/edit to the correct editor by role.
 */
const EditProfileGate = () => {
  const { user } = useSelector((state) => state.auth);

  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === "brand") {
    return <EditBrandProfile />;
  }
  if (user.role === "influencer") {
    return <EditInfluencerProfile />;
  }
  return <Navigate to="/profile" replace />;
};

export default EditProfileGate;
