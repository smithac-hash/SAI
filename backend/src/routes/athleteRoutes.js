
const express = require("express");
const jwt = require("jsonwebtoken");
const AssessmentResult = require("../models/AssessmentResult");
const ContactRequest = require("../models/ContactRequest");
const User = require("../models/User");
const { protect, allowRoles } = require("../middleware/auth");
const { verifyFace } = require("../utils/faceVerification");

const router = express.Router();

const ASSESSMENTS = [
  "Height",
  "Squat",
  "Squats",
  "Sit-ups",
  "Single-Leg Balance",
  "Push-ups",
  "Vertical Jump",
  "Plank",
  "Wall Sit",
  "High Knees",
  "Agility"
];

router.use(protect, allowRoles("athlete"));

// Verify the athlete's face for one specific assessment.
router.post("/assessment-verification", async (req, res, next) => {
  try {
    const { faceImage, test } = req.body;

    if (!faceImage || typeof faceImage !== "string") {
      return res.status(400).json({ message: "A face photo is required." });
    }

    if (!ASSESSMENTS.includes(test)) {
      return res.status(400).json({ message: "Invalid assessment name." });
    }

    const user = await User.findById(req.user._id).select("+faceTemplate");

    if (!user || !user.faceTemplate) {
      return res.status(403).json({
        message: "Face enrollment is required before assessments."
      });
    }

    const matched = await verifyFace(faceImage, user.faceTemplate);

    if (!matched) {
      return res.status(401).json({
        message: "Face did not match this athlete account."
      });
    }

    const verificationToken = jwt.sign(
      {
        purpose: "assessment",
        athleteId: user._id.toString(),
        test
      },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      message: "Assessment face verification successful.",
      verificationToken,
      test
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

router.patch("/discoverability", async (req, res, next) => {
  try {
    if (typeof req.body.discoverable !== "boolean") {
      return res.status(400).json({
        message: "discoverable must be true or false"
      });
    }

    req.user.discoverable = req.body.discoverable;
    await req.user.save();

    res.json({
      message: "Discoverability updated",
      discoverable: req.user.discoverable
    });
  } catch (error) {
    next(error);
  }
});

router.post("/results/sync", async (req, res, next) => {
  try {
    const results = req.body.results;

    if (!Array.isArray(results) || results.length > 200) {
      return res.status(400).json({
        message: "Send an array of up to 200 results"
      });
    }

    const valid = results.filter((item) =>
      item &&
      typeof item.test === "string" &&
      item.test.trim() &&
      Number.isFinite(Number(item.value)) &&
      typeof item.unit === "string"
    );

    // Require a valid, athlete-specific proof for every result.
    for (const item of valid) {
      if (typeof item.verificationToken !== "string") {
        return res.status(403).json({
          message: `Face verification is required for ${item.test}.`
        });
      }

      let proof;

      try {
        proof = jwt.verify(
          item.verificationToken,
          process.env.JWT_SECRET
        );
      } catch (_error) {
        return res.status(403).json({
          message: `The face verification for ${item.test} has expired. Please verify again.`
        });
      }

      if (
        proof.purpose !== "assessment" ||
        proof.athleteId !== req.user._id.toString() ||
        proof.test !== item.test.trim()
      ) {
        return res.status(403).json({
          message: `The face verification does not match ${item.test}.`
        });
      }
    }

    const operations = valid.map((item) => ({
      updateOne: {
        filter: {
          athlete: req.user._id,
          localId: String(item.id || "")
        },
        update: {
          $set: {
            test: item.test.trim(),
            value: Number(item.value),
            unit: item.unit.trim(),
            date: item.date ? new Date(item.date) : new Date(),
            details:
              item.details && typeof item.details === "object"
                ? item.details
                : {}
          }
        },
        upsert: true
      }
    })).filter((op) => op.updateOne.filter.localId);

    if (operations.length) {
      await AssessmentResult.bulkWrite(operations);
    }

    res.json({
      message: "Assessment results synced",
      synced: operations.length
    });
  } catch (error) {
    next(error);
  }
});

router.get("/my-results", async (req, res, next) => {
  try {
    const results = await AssessmentResult.find({
      athlete: req.user._id
    }).sort({ date: -1 });

    res.json({ results });
  } catch (error) {
    next(error);
  }
});

router.get("/contact-requests", async (req, res, next) => {
  try {
    const requests = await ContactRequest.find({
      athlete: req.user._id
    })
      .populate("coach", "name email organization specialization bio")
      .sort({ createdAt: -1 });

    res.json({ requests });
  } catch (error) {
    next(error);
  }
});

router.patch("/contact-requests/:id", async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!["accepted", "declined"].includes(status)) {
      return res.status(400).json({
        message: "Status must be accepted or declined"
      });
    }

    const request = await ContactRequest.findOne({
      _id: req.params.id,
      athlete: req.user._id
    });

    if (!request) {
      return res.status(404).json({
        message: "Contact request not found"
      });
    }

    request.status = status;
    await request.save();

    res.json({
      message: `Request ${status}`,
      request
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
