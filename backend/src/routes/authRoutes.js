
const express = require("express");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { createToken, publicUser } = require("../utils/authResponse");
const { enrollFace, verifyFace } = require("../utils/faceVerification");

const router = express.Router();

// Register a new account
router.post("/register", async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      role,
      age,
      gender,
      weight,
      organization,
      specialization,
      faceImage
    } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({
        message: "Name, email, password and role are required."
      });
    }

    if (!["athlete", "coach"].includes(role)) {
      return res.status(400).json({ message: "Invalid account role." });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = new User({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      age,
      gender,
      weight,
      organization,
      specialization
    });

    // New athlete accounts must enroll a face during registration.
    if (role === "athlete") {
      if (!faceImage) {
        return res.status(400).json({
          message: "A face photo is required for athlete registration."
        });
      }

      user.faceTemplate = await enrollFace(faceImage);
      user.faceEnrolledAt = new Date();
    }

    await user.save();

    const token = createToken(user);

    return res.status(201).json({
      token,
      user: publicUser(user)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }
    return next(error);
  }
});

// Enroll a face for an existing athlete account that has no template.
router.post("/enroll-face", async (req, res, next) => {
  try {
    const { email, password, faceImage } = req.body;

    if (!email || !password || !faceImage) {
      return res.status(400).json({
        message: "Email, password and a face photo are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
      role: "athlete"
    }).select("+passwordHash +faceTemplate");

    // Use the same response for an unknown account and a wrong password.
    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    // Do not allow this endpoint to overwrite an existing face template.
    if (user.faceTemplate) {
      return res.status(409).json({
        message: "A face is already enrolled for this account. Contact your administrator."
      });
    }

    // The face service rejects photos with no face or multiple faces.
    const encryptedTemplate = await enrollFace(faceImage);

    user.faceTemplate = encryptedTemplate;
    user.faceEnrolledAt = new Date();

    await user.save();

    return res.status(200).json({
      message: "Face enrollment completed. You can now log in."
    });
  } catch (error) {
    // Face processing/validation errors should be returned to the app.
    if (
      error.message &&
      (
        error.message.includes("face") ||
        error.message.includes("photo") ||
        error.message.includes("image") ||
        error.message.includes("Local face service")
      )
    ) {
      return res.status(422).json({ message: error.message });
    }

    return next(error);
  }
});

// Login
router.post("/login", async (req, res, next) => {
  try {
    const { email, password, faceImage } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail
    }).select("+passwordHash +faceTemplate");

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password."
      });
    }

    // Coaches continue to use password-only login.
    if (user.role === "athlete") {
      if (!faceImage) {
        return res.status(400).json({
          message: "A face photo is required for athlete login."
        });
      }

      // Never enroll a face automatically during login.
      if (!user.faceTemplate) {
        return res.status(403).json({
          message: "Face enrollment is required. Please enroll your face first."
        });
      }

      const matched = await verifyFace(faceImage, user.faceTemplate);

      if (!matched) {
        return res.status(401).json({
          message: "Face did not match this athlete account."
        });
      }
    }

    const token = createToken(user);

    return res.status(200).json({
      token,
      user: publicUser(user)
    });
  } catch (error) {
    if (
      error.message &&
      (
        error.message.includes("face") ||
        error.message.includes("photo") ||
        error.message.includes("image") ||
        error.message.includes("template") ||
        error.message.includes("Local face service")
      )
    ) {
      return res.status(422).json({ message: error.message });
    }

    return next(error);
  }
});

// Get the currently authenticated user's public profile
router.get("/me", require("../middleware/auth").protect, async (req, res) => {
  return res.json({ user: publicUser(req.user) });
});

module.exports = router;
